import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useDictionary } from '@/data/hooks'
import type { WordRecord } from '@/data/types'
import { db } from '@/db/db'
import { recordMistake, wordItem, charItem } from '@/db/learning'
import { rng, shuffle, similarChars, wordDistractors } from '@/domain/distractors'
import { Button, Card, cx, EmptyState, PageHeader, SectionTitle, Spinner, Tag } from '@/design/ui'

type Game = 'speed' | 'match' | 'detective'

const GAMES: { id: Game; name: string; zh: string; desc: string }[] = [
  { id: 'speed', name: 'Speed Recall', zh: '快速回忆', desc: '60 seconds: pick meanings of words you have studied. Wrong answers go to your Mistake Notebook.' },
  { id: 'match', name: 'Character Match', zh: '配对', desc: 'Pair characters with their meanings, using characters you have studied.' },
  { id: 'detective', name: 'Character Detective', zh: '找字', desc: 'A studied word with one character missing; the options are look-alikes.' },
]

export default function Games() {
  const dict = useDictionary()
  const [game, setGame] = useState<Game | null>(null)
  const started = useLiveQuery(async () => {
    const rows = await db.cards.toArray()
    const ids = new Set(rows.filter((r) => r.card.state !== 0).map((r) => r.itemId))
    const words = [...ids].filter((i) => i.startsWith('word:')).map((i) => dict.byId.get(i.slice(5))).filter((w): w is WordRecord => !!w && w.m.length > 0)
    const chars = [...ids].filter((i) => i.startsWith('char:')).map((i) => i.slice(5))
    return { words, chars }
  }, [dict])
  if (!started) return <Spinner />
  const enough = started.words.length >= 8

  return (
    <>
      <PageHeader
        title="Games"
        zh="游戏"
        lead="Short challenges that only use what you have actually studied, so play reinforces real memories. Points are just for fun — your schedule only changes through reviews."
      />
      {!enough ? (
        <EmptyState title="Study a few more words first">Games unlock after you have started at least 8 words (you have {started.words.length}).</EmptyState>
      ) : game === null ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {GAMES.map((g) => (
              <Card key={g.id} className="flex flex-col p-5">
                <p className="font-serif text-xl text-ink">
                  {g.name} <span className="hanzi text-base text-ink-3">{g.zh}</span>
                </p>
                <p className="mt-2 flex-1 text-sm text-ink-2">{g.desc}</p>
                <Button className="mt-4 self-start" variant="primary" onClick={() => setGame(g.id)}>
                  Play
                </Button>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-xs text-ink-3">Planned: Stroke Puzzle, Tone Challenge, Radical Puzzle, Memory Boss, Picture-to-Chinese (needs licensed illustrations).</p>
        </>
      ) : (
        <div>
          <Button variant="quiet" className="mb-4 -ml-3" onClick={() => setGame(null)}>
            ← All games
          </Button>
          {game === 'speed' && <SpeedRecall words={started.words} />}
          {game === 'match' && <Match words={started.words} chars={started.chars} />}
          {game === 'detective' && <Detective words={started.words} />}
        </div>
      )}
    </>
  )
}

function SpeedRecall({ words }: { words: WordRecord[] }) {
  const dict = useDictionary()
  const [end, setEnd] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [i, setI] = useState(0)
  const [score, setScore] = useState({ ok: 0, bad: 0 })
  const seed = useRef(Date.now())
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [end])
  const q = useMemo(() => {
    const r = rng(seed.current + i)
    const w = words[Math.floor(r() * words.length)]!
    const opts = shuffle([w, ...wordDistractors(dict, w, words.length > 10 ? words : dict.words, 3, r)], r)
    return { w, opts }
  }, [i, words, dict])
  const left = end ? Math.max(0, end - now) : 60_000
  if (!end)
    return (
      <Card className="p-8 text-center">
        <Button variant="primary" size="lg" onClick={() => setEnd(Date.now() + 60_000)}>
          Start 60 seconds
        </Button>
      </Card>
    )
  if (left === 0)
    return (
      <Card className="p-8 text-center">
        <p className="font-serif text-3xl text-ink">{score.ok} correct</p>
        <p className="text-ink-3">{score.bad} wrong · {Math.round((score.ok / Math.max(1, score.ok + score.bad)) * 100)}% accuracy</p>
        <Button className="mt-4" onClick={() => { setEnd(null); setScore({ ok: 0, bad: 0 }) }}>Play again</Button>
      </Card>
    )
  return (
    <Card className="p-8">
      <div className="mb-6 flex justify-between text-sm text-ink-3">
        <span className="tabular-nums">{(left / 1000).toFixed(0)} s</span>
        <span className="tabular-nums">{score.ok} pts</span>
      </div>
      <p className="hanzi text-center text-6xl text-ink">{q.w.s}</p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {q.opts.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={async () => {
              if (o.id === q.w.id) setScore((s) => ({ ...s, ok: s.ok + 1 }))
              else {
                setScore((s) => ({ ...s, bad: s.bad + 1 }))
                await recordMistake({ itemId: wordItem(q.w.id), skill: 'recognition', kind: 'meaning', module: 'game-speed', confusedWith: o.s })
              }
              setI((x) => x + 1)
            }}
            className="rounded-xs border border-line bg-surface px-4 py-3 text-left text-sm hover:border-ink"
          >
            {o.m[0]}
          </button>
        ))}
      </div>
    </Card>
  )
}

function Match({ words, chars }: { words: WordRecord[]; chars: string[] }) {
  const dict = useDictionary()
  const [round, setRound] = useState(0)
  const pairs = useMemo(() => {
    const r = rng(Date.now() + round)
    const fromChars = chars.map((c) => ({ k: c, m: dict.chars.get(c)?.d?.split(/[;,]/)[0] })).filter((x) => x.m)
    const src = fromChars.length >= 6 ? fromChars : words.map((w) => ({ k: w.s, m: w.m[0] }))
    return shuffle(src, r).slice(0, 6) as { k: string; m: string }[]
  }, [round, chars, words, dict])
  const tiles = useMemo(() => shuffle(pairs.flatMap((p) => [{ id: `${p.k}-h`, key: p.k, label: p.k, hanzi: true }, { id: `${p.k}-m`, key: p.k, label: p.m, hanzi: false }])), [pairs])
  const [open, setOpen] = useState<string[]>([])
  const [done, setDone] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)
  const finished = done.size === pairs.length
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-between text-sm text-ink-3">
        <span>
          {done.size}/{pairs.length} pairs
        </span>
        <span>{moves} moves</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {tiles.map((t) => {
          const isDone = done.has(t.key)
          const isOpen = open.includes(t.id)
          return (
            <button
              key={t.id}
              type="button"
              disabled={isDone || isOpen || open.length === 2}
              onClick={() => {
                const next = [...open, t.id]
                setOpen(next)
                if (next.length === 2) {
                  setMoves((m) => m + 1)
                  const [a, b] = next.map((id) => tiles.find((x) => x.id === id)!)
                  if (a!.key === b!.key && a!.hanzi !== b!.hanzi) {
                    setDone((d) => new Set(d).add(a!.key))
                    setOpen([])
                  } else setTimeout(() => setOpen([]), 800)
                }
              }}
              className={cx(
                'flex h-20 items-center justify-center rounded-xs border p-2 text-center',
                isDone ? 'border-jade bg-jade/10 text-ink' : isOpen ? 'border-ink bg-surface text-ink' : 'border-line bg-surface-2 text-transparent hover:border-ink-3',
                t.hanzi ? 'hanzi text-3xl' : 'text-xs',
              )}
              aria-label={isDone || isOpen ? t.label : 'hidden tile'}
            >
              {isDone || isOpen ? t.label : '?'}
            </button>
          )
        })}
      </div>
      {finished && (
        <div className="mt-6 text-center">
          <p className="font-serif text-xl text-ink">Cleared in {moves} moves</p>
          <Button className="mt-3" onClick={() => { setRound((r) => r + 1); setDone(new Set()); setMoves(0) }}>
            New board
          </Button>
        </div>
      )}
    </Card>
  )
}

function Detective({ words }: { words: WordRecord[] }) {
  const dict = useDictionary()
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const q = useMemo(() => {
    const r = rng(Date.now() + i)
    const multi = words.filter((w) => [...w.s].length >= 2)
    const w = (multi.length ? multi : words)[Math.floor(r() * (multi.length || words.length))]!
    const chars = [...w.s]
    const pos = Math.floor(r() * chars.length)
    const target = chars[pos]!
    const sims = similarChars(dict, target, 3).map((c) => c.c)
    return { w, pos, target, opts: shuffle([target, ...sims], r) }
  }, [i, words, dict])
  if (q.opts.length < 2) return <p className="text-sm text-ink-3">No look-alikes for this word; try again.</p>
  return (
    <Card className="p-8 text-center">
      <SectionTitle aside={<span className="text-sm text-ink-3">{score} found</span>}>Which character completes the word?</SectionTitle>
      <p className="hanzi text-6xl text-ink">
        {[...q.w.s].map((c, k) => (k === q.pos ? <span key={k} className="inline-block min-w-[1em] border-b-4 border-accent text-transparent">{picked ? c : '口'}</span> : <span key={k}>{c}</span>))}
      </p>
      <p className="mt-2 text-ink-2">{q.w.m[0]}</p>
      <div className="mt-6 flex justify-center gap-3">
        {q.opts.map((o) => (
          <button
            key={o}
            type="button"
            disabled={!!picked}
            onClick={async () => {
              setPicked(o)
              if (o === q.target) setScore((s) => s + 1)
              else await recordMistake({ itemId: charItem(q.target), skill: 'recognition', kind: 'similar-character', module: 'game-detective', confusedWith: o })
            }}
            className={cx('hanzi h-20 w-20 rounded-xs border text-4xl', !picked ? 'border-line bg-surface hover:border-ink' : o === q.target ? 'border-jade bg-jade/10' : picked === o ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50')}
          >
            {o}
          </button>
        ))}
      </div>
      {picked && (
        <Button className="mt-6" variant="primary" onClick={() => { setPicked(null); setI((x) => x + 1) }}>
          Next
        </Button>
      )}
      <p className="mt-4 text-xs text-ink-3">
        <Tag>look-alikes from curated pairs and shared components</Tag>
      </p>
    </Card>
  )
}
