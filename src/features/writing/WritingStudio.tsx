import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router'
import { audio } from '@/audio/speech'
import { useDictionary } from '@/data/hooks'
import type { CharRecord } from '@/data/types'
import { db } from '@/db/db'
import { charItem, gradeSkill } from '@/db/learning'
import { allCardsWithR } from '@/db/progress'
import { updateSettings, useSettings } from '@/db/settings'
import { similarChars } from '@/domain/distractors'
import { hasHan } from '@/domain/pinyin'
import { AudioButton, useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, EmptyState, PageHeader, SectionTitle, Segmented, Spinner, Tag } from '@/design/ui'
import { gradeFromQuiz, WriterBox, type QuizResult, type WriterHandle, type WriterMode } from './WriterBox'

type StudioMode = 'demo' | 'trace' | 'guided' | 'recall' | 'dictation-audio' | 'dictation-meaning'
type Queue = 'weak' | 'due' | 'level' | 'custom'

const MODES: { value: StudioMode; label: string; graded: boolean; hint: string }[] = [
  { value: 'demo', label: 'Watch', graded: false, hint: 'Animated stroke order. Step through or loop.' },
  { value: 'trace', label: 'Trace', graded: false, hint: 'Full outline; the correct stroke is hinted after one miss.' },
  { value: 'guided', label: 'Guided', graded: false, hint: 'Faint outline; hinted after two misses.' },
  { value: 'recall', label: 'From memory', graded: true, hint: 'No outline; hinted after three misses. Updates your handwriting schedule.' },
  { value: 'dictation-audio', label: 'Dictation', graded: true, hint: 'Hear the word, write the character. Updates your handwriting schedule.' },
  { value: 'dictation-meaning', label: 'From meaning', graded: true, hint: 'Read the meaning, write the character. Updates your handwriting schedule.' },
]

const writerMode = (m: StudioMode): WriterMode => (m === 'demo' ? 'demo' : m === 'trace' ? 'trace' : m === 'guided' ? 'guided' : 'recall')

export default function WritingStudio() {
  const dict = useDictionary()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const [params, setParams] = useSearchParams()
  const [mode, setMode] = useState<StudioMode>((params.get('mode') as StudioMode) ?? 'demo')
  const [queueKind, setQueueKind] = useState<Queue>(params.get('char') ? 'custom' : ((params.get('queue') as Queue) ?? 'weak'))
  const [custom, setCustom] = useState(params.get('char') ?? '')
  const [idx, setIdx] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [result, setResult] = useState<{ r: QuizResult; grade?: number } | null>(null)
  const [round, setRound] = useState(0)
  const [size, setSize] = useState(320)
  const writer = useRef<WriterHandle>(null)

  useEffect(() => {
    const fit = () => setSize(Math.min(360, Math.max(240, window.innerWidth - 64)))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const cards = useLiveQuery(() => allCardsWithR(), [])
  const history = useLiveQuery(() => db.writing.orderBy('at').reverse().limit(30).toArray(), [])

  const queue: CharRecord[] = useMemo(() => {
    const withStrokes = (c: CharRecord | undefined): c is CharRecord => !!c?.st
    if (queueKind === 'custom') return [...new Set(custom)].filter(hasHan).map((ch) => dict.chars.get(ch)).filter(withStrokes)
    if (!cards) return []
    const writing = cards.filter((c) => c.skill === 'writing' && c.band !== 'new')
    if (queueKind === 'weak')
      return writing
        .sort((a, b) => a.r - b.r || b.card.lapses - a.card.lapses)
        .slice(0, 20)
        .map((c) => dict.chars.get(c.itemId.slice(5)))
        .filter(withStrokes)
    if (queueKind === 'due')
      return writing
        .filter((c) => c.due <= Date.now())
        .sort((a, b) => a.r - b.r)
        .map((c) => dict.chars.get(c.itemId.slice(5)))
        .filter(withStrokes)
    return [...dict.chars.values()]
      .filter((c) => c.st && settings.levels.includes(c.lv[settings.curriculum] ?? -1))
      .sort((a, b) => (a.lv[settings.curriculum] ?? 9) - (b.lv[settings.curriculum] ?? 9) || (a.sc ?? 0) - (b.sc ?? 0))
  }, [queueKind, custom, cards, dict, settings.levels, settings.curriculum])

  const c = queue[idx % Math.max(1, queue.length)]
  useEffect(() => {
    setResult(null)
  }, [c?.c, mode, round])

  const modeDef = MODES.find((m) => m.value === mode)!
  const word = c ? dict.wordsByChar.get(c.c)?.slice().sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9))[0] : undefined

  // dictation: play automatically
  useEffect(() => {
    if (mode === 'dictation-audio' && c && audioOk) void audio.speak(word?.s ?? c.c, { rate: settings.speechRate }).catch(() => {})
  }, [mode, c?.c, round, audioOk]) // eslint-disable-line react-hooks/exhaustive-deps

  const onResult = async (r: QuizResult) => {
    if (!c) return
    let grade: number | undefined
    if (modeDef.graded) {
      grade = gradeFromQuiz(r)
      await gradeSkill({
        itemId: charItem(c.c),
        skill: 'writing',
        grade: grade as 1 | 2 | 3 | 4,
        module: 'writing-studio',
        ms: r.ms,
        ...(grade === 1 ? { mistake: { kind: 'stroke-order' as const, detail: `${r.totalMistakes} mistakes, ${r.hinted} hinted, ${r.backwards} backwards` } } : {}),
      })
    }
    await db.writing.add({
      char: c.c,
      at: Date.now(),
      mode: mode === 'demo' ? 'trace' : mode,
      strokes: r.strokes,
      mistakes: r.totalMistakes,
      hinted: r.hinted,
      ms: r.ms,
    })
    setResult(grade === undefined ? { r } : { r, grade })
  }

  return (
    <>
      <PageHeader
        title="Writing Studio"
        zh="书写"
        lead="Stroke order and handwriting from memory. Use a mouse, finger or stylus. Grading is measured by matching each stroke’s shape, position, order and direction — not by how beautiful it looks."
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented label="Mode" value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m.value, label: m.label }))} />
      </div>

      <div className="grid gap-10 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center">
          {!c ? (
            <div style={{ width: size }}>
              <EmptyState title={queueKind === 'custom' ? 'Type characters to practise' : 'Nothing in this queue yet'}>
                {queueKind === 'weak' || queueKind === 'due'
                  ? 'Handwriting cards appear after you learn characters on the Learning Path. Try “Level” or type characters.'
                  : 'Characters without stroke data are skipped.'}
              </EmptyState>
            </div>
          ) : (
            <>
              <Prompt mode={mode} c={c} word={word} />
              <WriterBox
                key={`${c.c}-${mode}-${round}`}
                ref={writer}
                char={c.c}
                mode={writerMode(mode)}
                size={size}
                speed={speed}
                autoplay={mode === 'demo'}
                onResult={(r) => void onResult(r)}
              />
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {mode === 'demo' ? (
                  <>
                    <Button size="sm" variant="primary" onClick={() => writer.current?.animate()}>
                      Play
                    </Button>
                    <Button size="sm" onClick={() => writer.current?.loop()}>
                      Loop
                    </Button>
                    <Segmented label="Speed" value={speed} onChange={setSpeed} options={[{ value: 0.5, label: '½×' }, { value: 1, label: '1×' }, { value: 2, label: '2×' }]} />
                  </>
                ) : (
                  <>
                    <Button size="sm" onClick={() => setRound((r) => r + 1)}>
                      Clear & retry
                    </Button>
                    <Button size="sm" variant="quiet" onClick={() => writer.current?.revealStroke()} disabled={!!result}>
                      Reveal stroke
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    setIdx((i) => i + 1)
                    setRound(0)
                  }}
                >
                  Next character →
                </Button>
              </div>
              {result && <ResultPanel result={result} graded={modeDef.graded} />}
              <p className="mt-3 max-w-xs text-center text-xs text-ink-3">{modeDef.hint}</p>
            </>
          )}
        </div>

        <aside className="min-w-0 space-y-8">
          <section>
            <SectionTitle>Practice queue</SectionTitle>
            <Segmented
              label="Queue"
              value={queueKind}
              onChange={(v) => {
                setQueueKind(v)
                setIdx(0)
                setParams({})
              }}
              options={[
                { value: 'weak', label: 'Weakest' },
                { value: 'due', label: 'Due' },
                { value: 'level', label: 'My levels' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            {queueKind === 'custom' && (
              <input
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value)
                  setIdx(0)
                }}
                placeholder="Type or paste characters, e.g. 休息"
                aria-label="Characters to practise"
                className="mt-3 h-10 w-full rounded-xs border border-line bg-surface px-3 outline-none focus:border-ink"
              />
            )}
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {queue.slice(0, 60).map((q, k) => (
                <li key={q.c}>
                  <button
                    type="button"
                    onClick={() => setIdx(k)}
                    className={cx('hanzi h-10 w-10 rounded-xs border text-xl', q.c === c?.c ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink-3')}
                    aria-label={`Practise ${q.c}`}
                  >
                    {q.c}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <SectionTitle>Grid</SectionTitle>
            <Segmented
              label="Writing grid"
              value={settings.grid}
              onChange={(g) => void updateSettings({ grid: g })}
              options={[
                { value: 'tian', label: '田 Tian zi ge' },
                { value: 'mi', label: '米 Mi zi ge' },
                { value: 'none', label: 'None' },
              ]}
            />
          </section>

          {c && <Compare c={c} />}

          <section>
            <SectionTitle>Recent attempts</SectionTitle>
            {!history ? (
              <Spinner />
            ) : history.length === 0 ? (
              <p className="text-sm text-ink-3">No attempts yet.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {history.slice(0, 12).map((h) => (
                  <li key={h.id} className="flex items-center gap-3 py-1.5">
                    <Link to={`/characters/${encodeURIComponent(h.char)}`} className="hanzi w-8 text-xl text-ink hover:text-accent">
                      {h.char}
                    </Link>
                    <Tag>{h.mode}</Tag>
                    <span className="text-ink-3">
                      {h.mistakes} mistakes{h.hinted ? `, ${h.hinted} hinted` : ''}
                    </span>
                    <span className="ml-auto text-xs text-ink-3">{(h.ms / 1000).toFixed(0)} s</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}

function Prompt({ mode, c, word }: { mode: StudioMode; c: CharRecord; word: { s: string; m: string[]; p: string } | undefined }) {
  if (mode === 'demo' || mode === 'trace' || mode === 'guided')
    return (
      <p className="mb-3 text-center text-sm text-ink-2">
        <span className="pinyin text-ink">{c.p.join(', ')}</span> — {c.d ?? word?.m[0] ?? ''}
      </p>
    )
  if (mode === 'dictation-audio')
    return (
      <div className="mb-3 flex items-center gap-3 text-sm text-ink-2">
        <AudioButton text={word?.s ?? c.c} label="dictation" />
        <span>
          Write the character {word && [...word.s].length > 1 ? `that appears as ${word.s.replace(c.c, '＿')} in this word` : 'you hear'}.
        </span>
      </div>
    )
  if (mode === 'dictation-meaning')
    return (
      <p className="mb-3 text-center text-sm text-ink-2">
        Write: <span className="font-medium text-ink">{c.d ?? word?.m[0] ?? '(no definition)'}</span>
      </p>
    )
  return (
    <p className="mb-3 text-center text-sm text-ink-2">
      Write from memory: <span className="pinyin text-ink">{c.p.join(', ')}</span> — {c.d ?? word?.m[0] ?? ''}
    </p>
  )
}

function ResultPanel({ result, graded }: { result: { r: QuizResult; grade?: number }; graded: boolean }) {
  const { r } = result
  return (
    <Card className="mt-4 w-full max-w-sm p-4 text-sm" role="status">
      <p className="mb-2 font-medium text-ink">
        {r.totalMistakes === 0 && !r.hinted ? 'Every stroke matched on the first try.' : 'Done — see where strokes slipped:'}
      </p>
      <div className="flex flex-wrap gap-1" aria-label="Mistakes per stroke">
        {r.perStroke.map((m, i) => (
          <span
            key={i}
            title={`Stroke ${i + 1}: ${m} mismatched attempt(s)`}
            className={cx('inline-flex h-6 min-w-6 items-center justify-center rounded-xs border px-1 text-[11px] tabular-nums', m === 0 ? 'border-jade/50 text-jade' : m < 3 ? 'border-gold/60 text-gold' : 'border-cinnabar/60 text-cinnabar')}
          >
            {i + 1}
          </span>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-ink-3">Mismatched attempts</dt>
        <dd className="text-ink tabular-nums">{r.totalMistakes}</dd>
        <dt className="text-ink-3">Hinted / revealed strokes</dt>
        <dd className="text-ink tabular-nums">
          {r.hinted} / {r.revealed}
        </dd>
        <dt className="text-ink-3">Drawn backwards</dt>
        <dd className="text-ink tabular-nums">{r.backwards}</dd>
        <dt className="text-ink-3">Time</dt>
        <dd className="text-ink tabular-nums">{(r.ms / 1000).toFixed(1)} s</dd>
      </dl>
      {graded && result.grade && (
        <p className="mt-3 text-xs text-ink-3">
          Recorded as <Tag>{['Again', 'Hard', 'Good', 'Easy'][result.grade - 1]}</Tag> for handwriting. Rule: any revealed stroke or 2+ hints → Again; 1 hint or many mismatches → Hard; flawless and quick → Easy.
        </p>
      )}
      {!graded && <p className="mt-3 text-xs text-ink-3">Practice mode — not counted as a review.</p>}
    </Card>
  )
}

function Compare({ c }: { c: CharRecord }) {
  const dict = useDictionary()
  const sim = similarChars(dict, c.c, 4).filter((x) => x.st)
  const [other, setOther] = useState<string | null>(null)
  useEffect(() => setOther(null), [c.c])
  if (!sim.length) return null
  const o = other ?? sim[0]!.c
  return (
    <section>
      <SectionTitle>Compare with a look-alike</SectionTitle>
      <div className="mb-3 flex gap-1.5">
        {sim.map((s) => (
          <button key={s.c} type="button" onClick={() => setOther(s.c)} className={cx('hanzi h-9 w-9 rounded-xs border text-lg', s.c === o ? 'border-ink' : 'border-line')}>
            {s.c}
          </button>
        ))}
      </div>
      <div className="flex gap-4">
        {[c.c, o].map((ch) => (
          <div key={ch} className="text-center">
            <WriterBox char={ch} mode="demo" size={130} />
            <p className="mt-1 text-xs text-ink-3">
              {ch} · {dict.chars.get(ch)?.sc} strokes
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
