import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useDictionary, useSentences } from '@/data/hooks'
import { db, type CardRow } from '@/db/db'
import { dueCards, gradeSkill } from '@/db/learning'
import { getSettings, useSettings } from '@/db/settings'
import { formatInterval, getScheduler, newCard, previewIntervals } from '@/domain/scheduler'
import { Button, Card, EmptyState, Meter, PageHeader, Spinner, Tag } from '@/design/ui'
import { ReviewCard, SKILL_PROMPT, type GradeEvent } from './ReviewCard'

export const PRACTICE_KEY = 'hanzi-atlas-practice'

export interface PracticeRequest {
  title: string
  /** explicit card ids (itemId::skill). Missing cards are created on first grade. */
  cardIds: string[]
  module: string
}

/** Start a practice session from another module. */
export function startPractice(navigate: (to: string) => void, req: PracticeRequest) {
  sessionStorage.setItem(PRACTICE_KEY, JSON.stringify(req))
  navigate('/review/session?practice=1')
}

/** Spread cards of the same item apart (interleaving). */
export function interleave(cards: CardRow[]): CardRow[] {
  const out: CardRow[] = []
  const rest = [...cards]
  while (rest.length) {
    const lastItem = out[out.length - 1]?.itemId
    const idx = rest.findIndex((c) => c.itemId !== lastItem)
    out.push(...rest.splice(idx === -1 ? 0 : idx, 1))
  }
  return out
}

export default function ReviewSession() {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const navigate = useNavigate()
  const [queue, setQueue] = useState<CardRow[] | null>(null)
  const [title, setTitle] = useState('Review')
  const [module, setModule] = useState('review')
  const [pos, setPos] = useState(0)
  const [stats, setStats] = useState({ done: 0, again: 0 })
  const [intervals, setIntervals] = useState<Partial<Record<1 | 2 | 3 | 4, string>>>({})

  useEffect(() => {
    void (async () => {
      const isPractice = new URLSearchParams(location.hash.split('?')[1] ?? '').has('practice')
      const raw = isPractice ? sessionStorage.getItem(PRACTICE_KEY) : null
      if (raw) {
        const req = JSON.parse(raw) as PracticeRequest
        setTitle(req.title)
        setModule(req.module)
        const existing = await db.cards.bulkGet(req.cardIds)
        const s = await getScheduler((await getSettings()).retention)
        const rows: CardRow[] = req.cardIds.map((id, i) => {
          const found = existing[i]
          if (found) return found
          const sep = id.lastIndexOf('::')
          const itemId = id.slice(0, sep)
          return {
            id,
            itemId,
            kind: itemId.startsWith('char:') ? 'char' : 'word',
            skill: id.slice(sep + 2) as CardRow['skill'],
            card: newCard(s, new Date()),
            due: Date.now(),
            addedAt: Date.now(),
          }
        })
        setQueue(interleave(rows))
      } else {
        const st = await getSettings()
        setQueue(interleave(await dueCards(Date.now(), st.dailyReviewLimit)))
      }
    })()
  }, [])

  const current = queue?.[pos]

  // FSRS interval previews for the self-grade buttons
  useEffect(() => {
    if (!current) return
    let live = true
    void (async () => {
      const s = await getScheduler(settings.retention)
      const fresh = (await db.cards.get(current.id))?.card ?? current.card
      const now = new Date()
      const p = previewIntervals(s, fresh, now)
      if (live) setIntervals({ 1: formatInterval(now, p[1]), 2: formatInterval(now, p[2]), 3: formatInterval(now, p[3]), 4: formatInterval(now, p[4]) })
    })()
    return () => {
      live = false
    }
  }, [current, settings.retention])

  const remainingBySkill = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of queue?.slice(pos) ?? []) m.set(c.skill, (m.get(c.skill) ?? 0) + 1)
    return m
  }, [queue, pos])

  if (!queue) return <Spinner label="Gathering due cards" />

  if (queue.length === 0)
    return (
      <>
        <PageHeader title={title} zh="复习" />
        <EmptyState title="Nothing is due" action={<Button onClick={() => navigate('/path')}>Learn new words</Button>}>
          Every memory is above your target retention right now. Come back later, or learn something new.
        </EmptyState>
      </>
    )

  if (!current)
    return (
      <>
        <PageHeader title={title} zh="复习" />
        <Card className="p-10 text-center">
          <p className="seal mx-auto h-16 w-16 rounded-xs text-3xl">毕</p>
          <h2 className="mt-4 font-serif text-2xl text-ink">Session complete</h2>
          <p className="mt-2 text-ink-2">
            {stats.done} reviews · {stats.again} forgotten ({stats.done ? Math.round(((stats.done - stats.again) / stats.done) * 100) : 0}% recalled)
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="primary" onClick={() => navigate('/')}>
              Back to today
            </Button>
            {stats.again > 0 && <Button onClick={() => navigate('/mistakes')}>Open mistake notebook</Button>}
          </div>
        </Card>
      </>
    )

  const onGrade = async (e: GradeEvent) => {
    const row = await gradeSkill({ itemId: current.itemId, skill: current.skill, grade: e.grade, module, ms: e.ms, ...(e.mistake ? { mistake: e.mistake } : {}) })
    if (e.writing) {
      await db.writing.add({ char: current.itemId.slice(5), at: Date.now(), mode: 'recall', strokes: e.writing.strokes, mistakes: e.writing.mistakes, hinted: e.writing.hinted, ms: e.ms })
    }
    setStats((s) => ({ done: s.done + 1, again: s.again + (e.grade === 1 ? 1 : 0) }))
    // short learning steps come back in the same session
    if (row.due - Date.now() < 20 * 60_000) setQueue((q) => [...q!, row])
    setPos((p) => p + 1)
  }

  return (
    <>
      <PageHeader
        title={title}
        zh="复习"
        lead={
          <span className="flex flex-wrap gap-2">
            {[...remainingBySkill].map(([sk, n]) => (
              <Tag key={sk}>
                {SKILL_PROMPT[sk as keyof typeof SKILL_PROMPT]} {n}
              </Tag>
            ))}
          </span>
        }
        actions={
          <Button variant="quiet" onClick={() => setPos(queue.length)}>
            End session
          </Button>
        }
      />
      <div className="mb-5 flex items-center gap-4">
        <Meter value={pos / queue.length} label="Session progress" />
        <span className="text-xs whitespace-nowrap text-ink-3 tabular-nums">
          {pos} / {queue.length}
        </span>
      </div>
      <Card className="min-h-[440px] p-6 sm:p-10">
        <div className="mb-6 flex justify-between text-xs text-ink-3">
          <Tag>{SKILL_PROMPT[current.skill]}</Tag>
          <span>{current.card.state === 0 ? 'new card' : current.card.lapses ? `forgotten ${current.card.lapses}×` : `${current.card.reps} reviews`}</span>
        </div>
        <ReviewCard key={`${current.id}-${pos}`} card={current} dict={dict} bank={bank} intervals={intervals} onGrade={(e) => void onGrade(e)} />
      </Card>
    </>
  )
}
