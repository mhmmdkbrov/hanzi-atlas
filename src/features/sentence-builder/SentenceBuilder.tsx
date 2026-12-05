import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useDictionary, useSentences } from '@/data/hooks'
import { tokensOf } from '@/data/load'
import type { SentenceRecord } from '@/data/types'
import { db } from '@/db/db'
import { recordMistake, wordItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { rng, shuffle } from '@/domain/distractors'
import { pickSentences, startedSimplified } from '@/domain/sentences'
import { Button, Card, cx, PageHeader, Segmented, Spinner, Tag } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'

const isWord = (t: string) => /\p{Script=Han}/u.test(t)

/**
 * Accept the original order, or any order that exactly matches ANOTHER real sentence
 * in the corpus built from the same words (a verified alternative). Anything else is
 * marked as not matching — which does not prove it is ungrammatical.
 */
export function judge(answer: string[], target: SentenceRecord, corpus: readonly SentenceRecord[]): 'exact' | 'alternative' | 'no-match' {
  const joined = answer.join('')
  const words = (s: SentenceRecord) => tokensOf(s).filter(isWord)
  if (joined === words(target).join('')) return 'exact'
  const key = [...answer].sort().join('|')
  for (const s of corpus) {
    const w = words(s)
    if (w.length === answer.length && [...w].sort().join('|') === key && w.join('') === joined) return 'alternative'
  }
  return 'no-match'
}

export default function SentenceBuilder() {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const [level, setLevel] = useState(Math.max(1, ...settings.levels))
  const [n, setN] = useState(0)
  const [score, setScore] = useState({ right: 0, total: 0 })
  const started = useLiveQuery(async () => startedSimplified(dict, (await db.cards.toArray()).filter((r) => r.card.state !== 0).map((r) => r.itemId)), [dict])
  const pool = useMemo(() => (started ? pickSentences(bank, dict, { maxLevel: level, minTokens: 4, maxTokens: 8, started }) : []), [bank, dict, level, started])
  if (!started) return <Spinner />
  const s = pool[Math.floor(rng(n * 53 + level)() * Math.min(300, pool.length))]

  return (
    <>
      <PageHeader
        title="Sentence Builder"
        zh="造句"
        lead="Rebuild real sentences from shuffled words. The meaning is given; put the words in natural Chinese order."
        actions={<span className="text-sm text-ink-3 tabular-nums">{score.right}/{score.total}</span>}
      />
      <div className="mb-6">
        <Segmented label="Max level" value={level} onChange={setLevel} options={[1, 2, 3, 4].map((l) => ({ value: l, label: `HSK 2021 ≤ ${l}` }))} />
      </div>
      {s ? (
        <Builder key={`${s.id}-${n}`} s={s} corpus={bank.all} onResult={(ok) => setScore((x) => ({ right: x.right + (ok ? 1 : 0), total: x.total + 1 }))} onNext={() => setN((x) => x + 1)} />
      ) : (
        <p className="text-sm text-ink-3">No sentences available.</p>
      )}
    </>
  )
}

function Builder({ s, corpus, onResult, onNext }: { s: SentenceRecord; corpus: readonly SentenceRecord[]; onResult: (ok: boolean) => void; onNext: () => void }) {
  const dict = useDictionary()
  const words = useMemo(() => tokensOf(s).filter(isWord), [s])
  const tiles = useMemo(() => {
    let t = shuffle(words.map((w, i) => ({ w, i })), rng(s.id))
    if (t.every((x, k) => x.i === k)) t = t.slice().reverse()
    return t
  }, [words, s.id])
  const [chosen, setChosen] = useState<number[]>([])
  const [verdict, setVerdict] = useState<ReturnType<typeof judge> | null>(null)
  const answer = chosen.map((k) => tiles[k]!.w)

  return (
    <Card className="p-6 sm:p-8">
      <p className="text-center text-lg text-ink-2">{s.en}</p>
      <div className="mt-6 flex min-h-16 flex-wrap items-center justify-center gap-2 rounded-xs border border-dashed border-line p-3" aria-label="Your sentence" aria-live="polite">
        {chosen.length === 0 && <span className="text-sm text-ink-3">Tap words below in order</span>}
        {chosen.map((k, pos) => {
          const wrongPos = verdict === 'no-match' && tiles[k]!.w !== words[pos]
          return (
            <button
              key={k}
              type="button"
              disabled={!!verdict}
              onClick={() => setChosen((c) => c.filter((x) => x !== k))}
              className={cx('hanzi rounded-xs border px-3 py-2 text-2xl', wrongPos ? 'border-cinnabar text-cinnabar' : 'border-ink bg-surface text-ink')}
            >
              {tiles[k]!.w}
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((t, k) =>
          chosen.includes(k) ? (
            <span key={k} className="hanzi rounded-xs border border-transparent px-3 py-2 text-2xl text-transparent" aria-hidden>
              {t.w}
            </span>
          ) : (
            <button key={k} type="button" disabled={!!verdict} onClick={() => setChosen((c) => [...c, k])} className="hanzi rounded-xs border border-line bg-surface px-3 py-2 text-2xl text-ink hover:border-ink">
              {t.w}
            </button>
          ),
        )}
      </div>
      <div className="mt-6 flex justify-center gap-2">
        {!verdict ? (
          <>
            <Button variant="quiet" onClick={() => setChosen([])} disabled={!chosen.length}>
              Clear
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={chosen.length !== tiles.length}
              onClick={async () => {
                const v = judge(answer, s, corpus)
                setVerdict(v)
                onResult(v !== 'no-match')
                if (v === 'no-match') {
                  const first = words.find((w, pos) => answer[pos] !== w)
                  const w = first ? dict.bySimp.get(first)?.[0] : undefined
                  if (w) await recordMistake({ itemId: wordItem(w.id), skill: 'recall', kind: 'grammar', module: 'sentence-builder', detail: answer.join(' ') })
                }
              }}
            >
              Check
            </Button>
          </>
        ) : (
          <div className="w-full">
            <p className={cx('mb-4 text-center', verdict === 'no-match' ? 'text-cinnabar' : 'text-jade')} role="status">
              {verdict === 'exact' && 'Correct — that is the original sentence.'}
              {verdict === 'alternative' && 'Accepted — that order also appears as a real sentence in the corpus.'}
              {verdict === 'no-match' &&
                'Not the original order. Words in red are in a different position. (Your version may still be acceptable — the app can only confirm orders found in real sentences.)'}
            </p>
            <SentenceView s={s} />
            <div className="mt-4 flex justify-end gap-2">
              <Tag>source: Tatoeba #{s.id}</Tag>
              <Button variant="primary" onClick={onNext}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
