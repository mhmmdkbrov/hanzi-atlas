import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { audio } from '@/audio/speech'
import { useCurricula, useDictionary, useSentences } from '@/data/hooks'
import { curriculumWords, zhOf } from '@/data/load'
import type { SentenceRecord, WordRecord } from '@/data/types'
import { db } from '@/db/db'
import { recordMistake, wordItem } from '@/db/learning'
import { allCardsWithR } from '@/db/progress'
import { useSettings } from '@/db/settings'
import { rng, shuffle, wordDistractors } from '@/domain/distractors'
import { wordTokens } from '@/domain/sentences'
import { Hanzi, Pinyin, useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, Meter, Notice, PageHeader, SectionTitle, Segmented, Spinner, Stat, Tag } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'

interface Item {
  id: string
  section: 'Listening' | 'Reading · words' | 'Reading · sentences'
  word: WordRecord
  prompt: 'audio' | 'hanzi' | 'cloze'
  sentence?: SentenceRecord
  options: string[]
  answer: string
}

function buildTest(words: WordRecord[], all: WordRecord[], sentences: SentenceRecord[], audioOk: boolean, seed: number, dict: Parameters<typeof wordDistractors>[0]): Item[] {
  const r = rng(seed)
  const pick = shuffle(words.filter((w) => w.m.length), r)
  const items: Item[] = []
  const meaningItem = (w: WordRecord, section: Item['section'], prompt: Item['prompt']): Item => {
    const d = wordDistractors(dict, w, all, 3, r)
    return { id: `${section}-${w.id}`, section, word: w, prompt, options: shuffle([w.m[0]!, ...d.map((x) => x.m[0]!)], r), answer: w.m[0]! }
  }
  if (audioOk) for (const w of pick.slice(0, 8)) items.push(meaningItem(w, 'Listening', 'audio'))
  for (const w of pick.slice(8, 20)) items.push(meaningItem(w, 'Reading · words', 'hanzi'))
  const levelSet = new Set(words.map((w) => w.s))
  const sents = shuffle(sentences.filter((s) => wordTokens(s).some((t) => levelSet.has(t) && [...t].length >= 1)), r).slice(0, 6)
  for (const s of sents) {
    const target = wordTokens(s).filter((t) => levelSet.has(t)).sort((a, b) => b.length - a.length)[0]!
    const w = dict.bySimp.get(target)![0]!
    const d = shuffle(all.filter((x) => x.s !== target && [...x.s].length === [...target].length), r).slice(0, 3)
    items.push({ id: `cloze-${s.id}`, section: 'Reading · sentences', word: w, prompt: 'cloze', sentence: s, options: shuffle([target, ...d.map((x) => x.s)], r), answer: target })
  }
  return items
}

export default function ExamCenter() {
  const dict = useDictionary()
  const bank = useSentences()
  const { curricula } = useCurricula()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const cur = curricula.find((c) => c.id === settings.curriculum)!
  const [level, setLevel] = useState(settings.levels[0] ?? 1)
  const [test, setTest] = useState<Item[] | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [deadline, setDeadline] = useState(0)
  const [now, setNow] = useState(Date.now())
  const cards = useLiveQuery(() => allCardsWithR(), [])
  const history = useLiveQuery(() => db.notes.where('itemId').startsWith('exam:').toArray(), [])

  useEffect(() => {
    if (!test || submitted) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [test, submitted])
  useEffect(() => {
    if (test && !submitted && deadline && now > deadline) void submit()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const levelWords = useMemo(() => curriculumWords(dict, settings.curriculum, [level]), [dict, settings.curriculum, level])
  const readiness = useMemo(() => {
    if (!cards) return null
    const solid = new Set(cards.filter((c) => c.skill === 'recognition' && (c.band === 'solid' || c.band === 'mastered')).map((c) => c.itemId))
    const lower = curriculumWords(dict, settings.curriculum, Array.from({ length: level }, (_, i) => i + 1))
    return { solid: lower.filter((w) => solid.has(wordItem(w.id))).length, total: lower.length }
  }, [cards, dict, settings.curriculum, level])

  const submit = async () => {
    if (!test || submitted) return
    setSubmitted(true)
    const wrong = test.filter((it) => answers[it.id] !== it.answer)
    for (const it of wrong)
      await recordMistake({ itemId: wordItem(it.word.id), skill: it.prompt === 'audio' ? 'listening' : 'recognition', kind: it.prompt === 'audio' ? 'listening' : 'meaning', module: 'exam-center', ...(answers[it.id] ? { detail: answers[it.id] } : {}) })
    await db.notes.put({
      itemId: `exam:${Date.now()}`,
      text: JSON.stringify({ curriculum: settings.curriculum, level, score: test.length - wrong.length, total: test.length }),
      updatedAt: Date.now(),
    })
  }

  if (!cards || !history) return <Spinner />

  if (!test)
    return (
      <>
        <PageHeader
          title="HSK Exam Center"
          zh="考试"
          lead="Timed practice built from the official word lists of your curriculum. These are original practice items in a simplified format — not official exam papers, and not a prediction of your score."
        />
        <div className="grid gap-10 lg:grid-cols-2">
          <section>
            <SectionTitle>Practice test</SectionTitle>
            <Segmented label="Level" value={level} onChange={setLevel} options={cur.levels.map((l) => ({ value: l.level, label: `${cur.shortName} L${l.level}` }))} />
            <ul className="mt-4 space-y-1 text-sm text-ink-2">
              <li>Listening · 8 items — hear a word, choose its meaning {audioOk === false && <Tag tone="gold">skipped: no Mandarin voice</Tag>}</li>
              <li>Reading · words · 12 items — choose the meaning</li>
              <li>Reading · sentences · 6 items — choose the missing word in a real sentence</li>
              <li>Time limit: 15 minutes</li>
            </ul>
            <p className="mt-3 text-xs text-ink-3">
              The real {cur.shortName} exam format differs by level (picture items, ordering, writing). Those formats need original illustrations and reviewed items and are not built
              yet.
            </p>
            <Button
              className="mt-5"
              variant="primary"
              size="lg"
              onClick={() => {
                setTest(buildTest(levelWords, dict.words, bank.all.filter((s) => s.lv > 0 && s.lv <= Math.max(level, 1)), audioOk === true, Date.now(), dict))
                setAnswers({})
                setSubmitted(false)
                setDeadline(Date.now() + 15 * 60_000)
              }}
            >
              Start timed test
            </Button>
          </section>
          <section>
            <SectionTitle>Vocabulary readiness (estimate)</SectionTitle>
            {readiness && (
              <>
                <Stat label={`${cur.shortName} levels 1–${level}`} value={`${Math.round((readiness.solid / Math.max(1, readiness.total)) * 100)}%`} hint={`${readiness.solid} of ${readiness.total} words with solid recognition`} />
                <div className="mt-3">
                  <Meter value={readiness.solid / Math.max(1, readiness.total)} label="Vocabulary readiness" tone="jade" />
                </div>
                <p className="mt-3 text-xs text-ink-3">Counts words whose recognition skill is solid or mastered by FSRS. Exams also test grammar, listening speed and reading fluency, so this is not a score prediction.</p>
              </>
            )}
            <SectionTitle>History</SectionTitle>
            {history.length === 0 ? (
              <p className="text-sm text-ink-3">No tests taken yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {history
                  .sort((a, b) => b.updatedAt - a.updatedAt)
                  .slice(0, 10)
                  .map((h) => {
                    const d = JSON.parse(h.text) as { curriculum: string; level: number; score: number; total: number }
                    return (
                      <li key={h.itemId} className="flex justify-between text-ink-2">
                        <span>
                          {d.curriculum} L{d.level}
                        </span>
                        <span className="tabular-nums">
                          {d.score}/{d.total} · {new Date(h.updatedAt).toLocaleDateString()}
                        </span>
                      </li>
                    )
                  })}
              </ul>
            )}
          </section>
        </div>
      </>
    )

  const remaining = Math.max(0, deadline - now)
  const score = test.filter((it) => answers[it.id] === it.answer).length
  const sections = [...new Set(test.map((t) => t.section))]

  return (
    <>
      <PageHeader
        title={`Practice test · ${cur.shortName} L${level}`}
        zh="模拟"
        lead={<Tag>original practice items — not official exam material</Tag>}
        actions={
          submitted ? (
            <Button onClick={() => setTest(null)}>Back</Button>
          ) : (
            <span className={cx('font-serif text-2xl tabular-nums', remaining < 60_000 ? 'text-cinnabar' : 'text-ink')} role="timer" aria-label="Time remaining">
              {Math.floor(remaining / 60000)}:{String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}
            </span>
          )
        }
      />
      {submitted && (
        <Card className="mb-8 p-5">
          <p className="font-serif text-2xl text-ink">
            {score} / {test.length}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {sections.map((s) => {
              const its = test.filter((t) => t.section === s)
              const ok = its.filter((t) => answers[t.id] === t.answer).length
              return (
                <div key={s}>
                  <div className="mb-1 flex justify-between text-xs text-ink-3">
                    <span>{s}</span>
                    <span>
                      {ok}/{its.length}
                    </span>
                  </div>
                  <Meter value={ok / its.length} label={s} />
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-ink-3">Wrong answers were added to your Mistake Notebook.</p>
        </Card>
      )}
      {sections.map((sec) => (
        <section key={sec} className="mb-10">
          <SectionTitle>{sec}</SectionTitle>
          <ol className="space-y-4">
            {test
              .filter((t) => t.section === sec)
              .map((it, k) => (
                <li key={it.id}>
                  <Card className="p-4">
                    <div className="flex items-start gap-4">
                      <span className="text-sm text-ink-3 tabular-nums">{k + 1}.</span>
                      <div className="min-w-0 flex-1">
                        {it.prompt === 'audio' && (
                          <Button size="sm" onClick={() => void audio.speak(it.word.s).catch(() => {})}>
                            ▶ Play
                          </Button>
                        )}
                        {it.prompt === 'hanzi' && <Hanzi text={it.word.s} className="text-3xl" colored={false} />}
                        {it.prompt === 'cloze' && it.sentence && (submitted ? <SentenceView s={it.sentence} highlight={it.answer} /> : <SentenceView s={it.sentence} hideWord={it.answer} showPinyin={false} showTranslation={false} />)}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {it.options.map((o) => {
                            const chosen = answers[it.id] === o
                            const state = !submitted ? (chosen ? 'chosen' : 'idle') : o === it.answer ? 'right' : chosen ? 'wrong' : 'dim'
                            return (
                              <button
                                key={o}
                                type="button"
                                disabled={submitted}
                                onClick={() => setAnswers((a) => ({ ...a, [it.id]: o }))}
                                className={cx(
                                  'rounded-xs border px-3 py-2 text-left text-sm',
                                  it.prompt === 'cloze' && 'hanzi text-lg',
                                  state === 'idle' && 'border-line bg-surface hover:border-ink-3',
                                  state === 'chosen' && 'border-ink bg-ink text-bg',
                                  state === 'right' && 'border-jade bg-jade/10',
                                  state === 'wrong' && 'border-cinnabar bg-cinnabar/10',
                                  state === 'dim' && 'border-line opacity-50',
                                )}
                              >
                                {o}
                              </button>
                            )
                          })}
                        </div>
                        {submitted && answers[it.id] !== it.answer && (
                          <p className="mt-3 text-sm text-ink-2">
                            <span className="hanzi text-ink">{it.word.s}</span> <Pinyin marked={it.word.p} numeric={it.word.n} /> — {it.word.m.slice(0, 2).join('; ')}
                            {it.sentence && <span className="block text-xs text-ink-3">“{zhOf(it.sentence)}” — {it.sentence.en}</span>}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
          </ol>
        </section>
      ))}
      {!submitted && (
        <div className="flex items-center justify-end gap-3">
          <span className="text-sm text-ink-3">
            {Object.keys(answers).length}/{test.length} answered
          </span>
          <Button variant="primary" size="lg" onClick={() => void submit()}>
            Submit
          </Button>
        </div>
      )}
      {audioOk === false && <Notice>Listening items were skipped because no Mandarin voice is available.</Notice>}
    </>
  )
}
