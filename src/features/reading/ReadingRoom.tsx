import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { audio } from '@/audio/speech'
import { useDictionary, useSentences } from '@/data/hooks'
import { zhOf } from '@/data/load'
import type { SentenceRecord } from '@/data/types'
import { db } from '@/db/db'
import { recordMistake, wordItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { rng, shuffle } from '@/domain/distractors'
import { coverage, pickSentences, startedSimplified, wordTokens } from '@/domain/sentences'
import { Button, Card, cx, Meter, Notice, PageHeader, SectionTitle, Segmented, Spinner, Tag, Toggle } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'

export default function ReadingRoom() {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const [level, setLevel] = useState(Math.max(1, ...settings.levels))
  const [set, setSet] = useState(0)
  const [py, setPy] = useState(settings.showPinyin)
  const [en, setEn] = useState(false)
  const [quiz, setQuiz] = useState(false)
  const started = useLiveQuery(async () => startedSimplified(dict, (await db.cards.toArray()).filter((r) => r.card.state !== 0).map((r) => r.itemId)), [dict])
  const history = useLiveQuery(() => db.notes.get('reading:history'), [])

  const pool = useMemo(() => (started ? pickSentences(bank, dict, { maxLevel: level, minTokens: 4, maxTokens: 14, started }) : []), [bank, dict, level, started])
  const page = useMemo(() => {
    const r = rng(set * 97 + level)
    // mix: mostly well-covered sentences, a few stretch ones (i+1)
    const easy = pool.slice(0, 300)
    const stretch = pool.slice(300)
    return shuffle(easy, r).slice(0, 7).concat(shuffle(stretch, r).slice(0, 3))
  }, [pool, set, level])

  if (!started) return <Spinner />
  const cov = page.length ? page.reduce((s, x) => s + coverage(x, dict, started), 0) / page.length : 0
  const unknown = [...new Set(page.flatMap(wordTokens))].filter((t) => !started.has(t) && dict.bySimp.has(t))

  return (
    <>
      <PageHeader
        title="Reading Room"
        zh="阅读"
        lead="Graded reading with real sentences, ordered by how many words you know, with a few “stretch” sentences per page."
      />
      <Notice>
        Graded stories and longer passages are not bundled yet — they need carefully written, reviewed texts. Reading practice here uses graded real-world sentences from Tatoeba.
      </Notice>
      <div className="mt-6 mb-6 flex flex-wrap items-center gap-4">
        <Segmented label="Max level" value={level} onChange={(v) => { setLevel(v); setSet(0) }} options={[1, 2, 3, 4].map((l) => ({ value: l, label: `HSK 2021 ≤ ${l}` }))} />
        <div className="w-44">
          <Toggle checked={py} onChange={setPy} label="Pinyin" />
        </div>
        <div className="w-44">
          <Toggle checked={en} onChange={setEn} label="Translations" />
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_260px]">
        <article className="min-w-0">
          <div className="mb-4 flex items-center gap-3 text-xs text-ink-3">
            <span>Known-word coverage</span>
            <span className="w-40">
              <Meter value={cov} label="Known word coverage" tone={cov > 0.9 ? 'jade' : 'gold'} />
            </span>
            <span className="tabular-nums">{Math.round(cov * 100)}%</span>
            <Button size="sm" variant="quiet" className="ml-auto" onClick={() => void audio.speak(page.map(zhOf).join(''), { rate: settings.speechRate }).catch(() => {})}>
              ▶ Read page aloud
            </Button>
          </div>
          {quiz ? (
            <Quiz page={page} onDone={() => setQuiz(false)} />
          ) : (
            <ol className="space-y-7">
              {page.map((s) => (
                <li key={s.id}>
                  <SentenceView s={s} showPinyin={py} showTranslation={en} />
                </li>
              ))}
            </ol>
          )}
          <div className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6">
            {!quiz && (
              <Button variant="primary" onClick={() => setQuiz(true)}>
                Check comprehension
              </Button>
            )}
            <Button
              onClick={async () => {
                const prev = Number(history?.text ?? 0)
                await db.notes.put({ itemId: 'reading:history', text: String(prev + page.length), updatedAt: Date.now() })
                setSet((x) => x + 1)
                setQuiz(false)
              }}
            >
              Next page →
            </Button>
          </div>
        </article>
        <aside>
          <SectionTitle>New words on this page</SectionTitle>
          {unknown.length === 0 ? (
            <p className="text-sm text-ink-3">You have started every word here.</p>
          ) : (
            <ul className="space-y-1">
              {unknown.map((t) => {
                const w = dict.bySimp.get(t)![0]!
                return (
                  <li key={t} className="flex items-center gap-2 text-sm">
                    <span className="hanzi text-lg text-ink">{t}</span>
                    <span className="truncate text-ink-3">{w.m[0]}</span>
                    <button
                      type="button"
                      className="ml-auto shrink-0 text-xs text-accent hover:underline"
                      onClick={() => void db.bookmarks.put({ itemId: wordItem(w.id), addedAt: Date.now() })}
                    >
                      save
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-6 text-xs text-ink-3">Sentences read: {Number(history?.text ?? 0)}</p>
        </aside>
      </div>
    </>
  )
}

/** Comprehension: pick the right translation for each sentence; then a cloze item. */
function Quiz({ page, onDone }: { page: SentenceRecord[]; onDone: () => void }) {
  const dict = useDictionary()
  const items = useMemo(() => {
    const r = rng(page[0]?.id ?? 1)
    return shuffle(page, r)
      .slice(0, 5)
      .map((s, i) => {
        if (i % 2 === 0) {
          const opts = shuffle([s.en, ...shuffle(page.filter((o) => o.id !== s.id), r).slice(0, 2).map((o) => o.en)], r)
          return { kind: 'meaning' as const, s, opts, answer: s.en }
        }
        const target = wordTokens(s).slice().sort((a, b) => b.length - a.length)[0]!
        const distract = shuffle(dict.words.filter((w) => w.s !== target && [...w.s].length === [...target].length && w.lv.hsk2021 !== undefined), r).slice(0, 2).map((w) => w.s)
        return { kind: 'cloze' as const, s, opts: shuffle([target, ...distract], r), answer: target }
      })
  }, [page, dict])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const done = Object.keys(answers).length === items.length
  const score = items.filter((it, i) => answers[i] === it.answer).length
  return (
    <div className="space-y-8">
      {items.map((it, i) => (
        <Card key={i} className="p-5">
          <p className="mb-3 text-xs text-ink-3">{it.kind === 'meaning' ? 'What does this sentence mean?' : 'Which word fills the gap?'}</p>
          {it.kind === 'meaning' ? (
            <p lang="zh-CN" className="hanzi text-2xl text-ink">
              {zhOf(it.s)}
            </p>
          ) : (
            <SentenceView s={it.s} hideWord={it.answer} showPinyin={false} showTranslation={false} />
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {it.opts.map((o) => {
              const a = answers[i]
              return (
                <button
                  key={o}
                  type="button"
                  disabled={!!a}
                  onClick={async () => {
                    setAnswers((x) => ({ ...x, [i]: o }))
                    if (o !== it.answer && it.kind === 'cloze') {
                      const w = dict.bySimp.get(it.answer)?.[0]
                      if (w) await recordMistake({ itemId: wordItem(w.id), skill: 'recall', kind: 'wrong-character', module: 'reading-room', confusedWith: o })
                    }
                  }}
                  className={cx(
                    'rounded-xs border px-3 py-2 text-left text-sm',
                    it.kind === 'cloze' && 'hanzi text-center text-lg',
                    !a ? 'border-line bg-surface hover:border-ink' : o === it.answer ? 'border-jade bg-jade/10' : a === o ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50',
                  )}
                >
                  {o}
                </button>
              )
            })}
          </div>
        </Card>
      ))}
      {done && (
        <div className="flex items-center gap-4">
          <p className="font-serif text-xl text-ink">
            {score}/{items.length} correct
          </p>
          <Tag>comprehension items generated from this page</Tag>
          <Button onClick={onDone}>Back to the text</Button>
        </div>
      )}
    </div>
  )
}
