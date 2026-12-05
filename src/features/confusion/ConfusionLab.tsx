import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router'
import { useDictionary } from '@/data/hooks'
import { CONFUSABLES } from '@/data/confusables'
import { db } from '@/db/db'
import { charItem, recordMistake } from '@/db/learning'
import { rng, similarChars } from '@/domain/distractors'
import { AudioButton } from '@/design/chinese'
import { Button, Card, cx, EmptyState, PageHeader, SectionTitle, Tag } from '@/design/ui'
import { Breakdown } from '@/features/characters/parts'
import { WriterBox } from '@/features/writing/WriterBox'

interface Pair {
  a: string
  b: string
  note?: string
  source: 'curated' | 'yours' | 'similar'
}

export default function ConfusionLab() {
  const dict = useDictionary()
  const [params, setParams] = useSearchParams()
  const mine = useLiveQuery(() => db.mistakes.where('kind').anyOf('similar-character', 'wrong-character').toArray(), [])

  const pairs: Pair[] = useMemo(() => {
    const out: Pair[] = []
    const seen = new Set<string>()
    const add = (p: Pair) => {
      const k = [p.a, p.b].sort().join('')
      if (seen.has(k) || p.a === p.b || !dict.chars.has(p.a) || !dict.chars.has(p.b)) return
      seen.add(k)
      out.push(p)
    }
    for (const m of mine ?? []) {
      if (!m.confusedWith || !m.itemId.startsWith('word:')) continue
      const w = dict.byId.get(m.itemId.slice(5))
      if (!w || [...w.s].length !== [...m.confusedWith].length) continue
      const a = [...w.s]
      const b = [...m.confusedWith]
      a.forEach((c, i) => c !== b[i] && add({ a: c, b: b[i]!, source: 'yours' }))
    }
    for (const p of CONFUSABLES) add({ ...p, source: 'curated' })
    return out
  }, [dict, mine])

  const c = params.get('c')
  const d = params.get('d')
  const selected: Pair | null = c
    ? (pairs.find((p) => (p.a === c && (!d || p.b === d)) || (p.b === c && (!d || p.a === d))) ??
      (d ? { a: c, b: d, source: 'yours' } : similarChars(dict, c, 1)[0] ? { a: c, b: similarChars(dict, c, 1)[0]!.c, source: 'similar' } : null))
    : (pairs[0] ?? null)

  return (
    <>
      <PageHeader title="Confusion Lab" zh="辨析" lead="Tell look-alike characters apart: compare structure and strokes, then drill the difference." />
      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside>
          <SectionTitle>Pairs</SectionTitle>
          <ul className="flex flex-wrap gap-1.5 lg:flex-col">
            {pairs.map((p) => {
              const active = selected && [p.a, p.b].sort().join() === [selected.a, selected.b].sort().join()
              return (
                <li key={p.a + p.b}>
                  <button
                    type="button"
                    onClick={() => setParams({ c: p.a, d: p.b })}
                    className={cx('flex w-full items-center gap-2 rounded-xs border px-3 py-1.5 text-left', active ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink-3')}
                  >
                    <span className="hanzi text-xl">
                      {p.a} · {p.b}
                    </span>
                    {p.source === 'yours' && <span className="ml-auto text-[10px] tracking-wide uppercase">yours</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>
        <div className="min-w-0">{selected ? <PairView key={selected.a + selected.b} pair={selected} /> : <EmptyState title="No pairs yet" />}</div>
      </div>
    </>
  )
}

function PairView({ pair }: { pair: Pair }) {
  const dict = useDictionary()
  const [drill, setDrill] = useState(false)
  const note = pair.note ?? CONFUSABLES.find((p) => (p.a === pair.a && p.b === pair.b) || (p.a === pair.b && p.b === pair.a))?.note
  return (
    <div>
      {note ? (
        <p className="mb-6 rounded-xs border-l-2 border-gold bg-gold/5 px-4 py-3 text-ink">{note}</p>
      ) : (
        <p className="mb-6 text-sm text-ink-3">No curated note for this pair yet — compare the decompositions and stroke animations below.</p>
      )}
      <div className="grid gap-6 sm:grid-cols-2">
        {[pair.a, pair.b].map((ch) => {
          const cr = dict.chars.get(ch)!
          return (
            <Card key={ch} className="p-5">
              <div className="flex justify-center">{cr.st ? <WriterBox char={ch} mode="demo" size={200} /> : <span className="hanzi text-8xl">{ch}</span>}</div>
              <div className="mt-4 flex items-center justify-center gap-2">
                <span className="pinyin text-lg text-ink">{cr.p.join(', ')}</span>
                <AudioButton text={ch} size="sm" />
              </div>
              <p className="mt-1 text-center text-sm text-ink-2">{cr.d ?? dict.bySimp.get(ch)?.[0]?.m[0] ?? '—'}</p>
              <p className="mt-1 text-center text-xs text-ink-3">
                {cr.sc} strokes · radical {cr.r}
              </p>
              <div className="mt-4 border-t border-line pt-4">
                <Breakdown c={cr} dict={dict} />
              </div>
            </Card>
          )
        })}
      </div>
      <div className="mt-8">{drill ? <Drill pair={pair} onExit={() => setDrill(false)} /> : <Button variant="primary" size="lg" onClick={() => setDrill(true)}>Drill this pair (10 rounds)</Button>}</div>
    </div>
  )
}

function Drill({ pair, onExit }: { pair: Pair; onExit: () => void }) {
  const dict = useDictionary()
  const rounds = useMemo(() => {
    const r = rng(Date.now())
    return Array.from({ length: 10 }, (_, i) => ({ target: r() < 0.5 ? pair.a : pair.b, cue: i % 2 === 0 ? 'meaning' : 'pinyin', swap: r() < 0.5 }) as const)
  }, [pair])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  if (i >= rounds.length)
    return (
      <Card className="p-6 text-center">
        <p className="font-serif text-xl text-ink">
          {score} / {rounds.length} correct
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button onClick={onExit}>Done</Button>
        </div>
      </Card>
    )
  const r = rounds[i]!
  const cr = dict.chars.get(r.target)!
  const options = r.swap ? [pair.b, pair.a] : [pair.a, pair.b]
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-between text-xs text-ink-3">
        <Tag>
          round {i + 1}/{rounds.length}
        </Tag>
        <span>score {score}</span>
      </div>
      <p className="text-center text-sm text-ink-3">Which character is…</p>
      <p className="mt-1 text-center text-2xl text-ink">{r.cue === 'meaning' ? (cr.d ?? dict.bySimp.get(r.target)?.[0]?.m[0] ?? cr.p[0]) : <span className="pinyin">{cr.p.join(', ')}</span>}</p>
      <div className="mt-6 flex justify-center gap-4">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={picked !== null}
            onClick={async () => {
              setPicked(o)
              if (o === r.target) setScore((s) => s + 1)
              else await recordMistake({ itemId: charItem(r.target), skill: 'recognition', kind: 'similar-character', module: 'confusion-lab', confusedWith: o })
              setTimeout(() => {
                setPicked(null)
                setI((x) => x + 1)
              }, 700)
            }}
            className={cx(
              'hanzi h-28 w-28 rounded-xs border text-6xl',
              picked === null ? 'border-line bg-surface hover:border-ink' : o === r.target ? 'border-jade bg-jade/10' : picked === o ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50',
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </Card>
  )
}
