import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { audio } from '@/audio/speech'
import { useDictionary, useSentences } from '@/data/hooks'
import { zhOf } from '@/data/load'
import type { SentenceRecord } from '@/data/types'
import { db } from '@/db/db'
import { recordMistake } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { rng, shuffle } from '@/domain/distractors'
import { charDiff, pickSentences, startedSimplified, wordTokens } from '@/domain/sentences'
import { useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, Notice, PageHeader, Segmented, Spinner, Tag } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'

type Mode = 'comprehension' | 'dictation' | 'cloze'

export default function ListeningLab() {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const [mode, setMode] = useState<Mode>('comprehension')
  const [level, setLevel] = useState(Math.max(...settings.levels, 1))
  const [n, setN] = useState(0)
  const [score, setScore] = useState({ right: 0, total: 0 })
  const started = useLiveQuery(async () => {
    const rows = await db.cards.toArray()
    return startedSimplified(dict, rows.filter((r) => r.card.state !== 0).map((r) => r.itemId))
  }, [dict])

  const pool = useMemo(() => (started ? pickSentences(bank, dict, { maxLevel: level, minTokens: 3, maxTokens: 10, started, minCoverage: 0 }) : []), [bank, dict, level, started])
  if (!started) return <Spinner />

  // Prefer sentences with mostly-known words, but rotate through the pool deterministically.
  const s = pool.length ? pool[Math.floor(rng(n * 31 + level)() * Math.min(pool.length, 400))] : undefined

  return (
    <>
      <PageHeader
        title="Listening Lab"
        zh="听力"
        lead="Real example sentences (Tatoeba) graded by HSK 2021 level and ordered by how many of their words you already know. Audio is synthesized by your browser."
      />
      {audioOk === false ? (
        <Notice tone="warn">Listening practice needs a Mandarin voice in your browser. See Settings → Audio for how to install one.</Notice>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <Segmented
              label="Exercise"
              value={mode}
              onChange={(m) => {
                setMode(m)
                setN((x) => x + 1)
              }}
              options={[
                { value: 'comprehension', label: 'Comprehension' },
                { value: 'dictation', label: 'Dictation' },
                { value: 'cloze', label: 'Missing word' },
              ]}
            />
            <Segmented label="Max level" value={level} onChange={setLevel} options={[1, 2, 3, 4].map((l) => ({ value: l, label: `≤ L${l}` }))} />
            <span className="ml-auto text-sm text-ink-3 tabular-nums">
              {score.right}/{score.total} correct
            </span>
          </div>
          {!s ? (
            <p className="text-sm text-ink-3">No sentences at this level.</p>
          ) : (
            <Card className="p-6 sm:p-8">
              <Exercise
                key={`${mode}-${s.id}-${n}`}
                mode={mode}
                s={s}
                pool={pool}
                onResult={(ok) => setScore((x) => ({ right: x.right + (ok ? 1 : 0), total: x.total + 1 }))}
                onNext={() => setN((x) => x + 1)}
              />
            </Card>
          )}
        </>
      )}
    </>
  )
}

function Exercise({ mode, s, pool, onResult, onNext }: { mode: Mode; s: SentenceRecord; pool: SentenceRecord[]; onResult: (ok: boolean) => void; onNext: () => void }) {
  const dict = useDictionary()
  const settings = useSettings()
  const zh = zhOf(s)
  const [done, setDone] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const play = (rate = settings.speechRate) => void audio.speak(zh, { rate }).catch(() => {})

  const options = useMemo(() => {
    const r = rng(s.id)
    if (mode === 'comprehension') {
      const others = shuffle(pool.filter((o) => o.id !== s.id && Math.abs(o.t.length - s.t.length) < 8), r).slice(0, 3)
      return shuffle([s.en, ...others.map((o) => o.en)], r)
    }
    if (mode === 'cloze') {
      const toks = wordTokens(s)
      const target = toks.slice().sort((a, b) => b.length - a.length)[0]!
      const sameLen = dict.words.filter((w) => w.s !== target && [...w.s].length === [...target].length && w.lv.hsk2021 !== undefined)
      return shuffle([target, ...shuffle(sameLen, r).slice(0, 3).map((w) => w.s)], r)
    }
    return []
  }, [mode, s, pool, dict])
  const clozeTarget = mode === 'cloze' ? wordTokens(s).slice().sort((a, b) => b.length - a.length)[0] : undefined

  const controls = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button variant="primary" size="lg" onClick={() => play()} autoFocus>
        ▶ Play
      </Button>
      <Button size="lg" onClick={() => play(0.55)}>
        Slow
      </Button>
    </div>
  )

  const after = done && (
    <div className="mt-8 border-t border-line pt-6">
      <SentenceView s={s} {...(clozeTarget ? { highlight: clozeTarget } : {})} />
      <div className="mt-5 flex justify-end">
        <Button variant="primary" onClick={onNext}>
          Next sentence
        </Button>
      </div>
    </div>
  )

  if (mode === 'dictation') {
    const diff = done ? charDiff(zh, typed) : []
    const ok = done && diff.every((d) => d.ok)
    return (
      <div>
        <p className="mb-4 text-center text-sm text-ink-3">Listen and write the sentence in characters (use your Chinese keyboard / IME).</p>
        {controls}
        <form
          className="mt-6 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (done || !typed.trim()) return
            const d = charDiff(zh, typed)
            const good = d.every((x) => x.ok)
            setDone(true)
            onResult(good)
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            readOnly={done}
            lang="zh-CN"
            aria-label="Your dictation"
            className="hanzi h-12 min-w-0 flex-1 rounded-xs border border-line bg-surface px-4 text-xl outline-none focus:border-ink"
          />
          <Button type="submit" variant="primary" size="lg" disabled={done || !typed.trim()}>
            Check
          </Button>
        </form>
        {done && (
          <p className="mt-4 text-center text-2xl" aria-label="Comparison with the sentence">
            {diff.map((d, i) => (
              <span key={i} className={cx('hanzi', d.ok ? 'text-jade' : 'text-cinnabar underline decoration-2 underline-offset-4')}>
                {d.ch}
              </span>
            ))}
            <span className="block text-sm text-ink-3">{ok ? 'Perfect.' : `${diff.filter((d) => !d.ok).length} character(s) missed or different (underlined).`}</span>
          </p>
        )}
        {after}
      </div>
    )
  }

  return (
    <div>
      <p className="mb-4 text-center text-sm text-ink-3">{mode === 'comprehension' ? 'Listen, then choose the meaning.' : 'Listen, then choose the missing word.'}</p>
      {controls}
      {mode === 'cloze' && (
        <div className="mt-6 text-center">
          <SentenceView s={s} hideWord={clozeTarget!} showTranslation={false} showPinyin={false} />
        </div>
      )}
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const correct = mode === 'comprehension' ? o === s.en : o === clozeTarget
          return (
            <button
              key={o}
              type="button"
              disabled={done}
              onClick={async () => {
                setPicked(o)
                setDone(true)
                onResult(correct)
                if (!correct && mode === 'cloze' && clozeTarget) {
                  const w = dict.bySimp.get(clozeTarget)?.[0]
                  if (w) await recordMistake({ itemId: `word:${w.id}`, skill: 'listening', kind: 'listening', module: 'listening-lab', confusedWith: o })
                }
              }}
              className={cx(
                'min-h-12 rounded-xs border px-4 py-2 text-left',
                mode === 'cloze' && 'hanzi text-center text-xl',
                !done ? 'border-line bg-surface hover:border-ink' : correct ? 'border-jade bg-jade/10' : picked === o ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50',
              )}
            >
              {o}
            </button>
          )
        })}
      </div>
      {done && mode === 'comprehension' && <p className="mt-3 text-center text-xs text-ink-3"><Tag>translation from Tatoeba</Tag></p>}
      {after}
    </div>
  )
}
