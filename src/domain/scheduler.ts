/**
 * The only module that talks to ts-fsrs. Swap the algorithm here.
 *
 * ts-fsrs v6 (MIT) — FSRS with default parameters; desired retention is learner-adjustable.
 */
import { DefaultScheduler, Rating } from 'ts-fsrs'

export type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>
/**
 * Persisted card shape (FSRS-7 memory state, as produced by ts-fsrs v6 at runtime).
 * Declared explicitly because the library's exported types are a union across models.
 */
export interface StoredCard {
  cardId: string | number
  stability: number
  stabilityFast: number
  difficulty: number
  dueAt: Date
  lastReviewAt: Date | null
  reps: number
  lapses: number
  scheduledDays: number
  learningStep: number
  /** 0 new · 1 learning · 2 review · 3 relearning */
  state: number
  scheduleStatus: string
}
export type Grade = 1 | 2 | 3 | 4

export const GRADES: readonly { grade: Grade; label: string; key: string }[] = [
  { grade: 1, label: 'Again', key: '1' },
  { grade: 2, label: 'Hard', key: '2' },
  { grade: 3, label: 'Good', key: '3' },
  { grade: 4, label: 'Easy', key: '4' },
]

const cache = new Map<number, Promise<Scheduler>>()

export function getScheduler(retention = 0.9): Promise<Scheduler> {
  const r = Math.round(Math.min(0.97, Math.max(0.7, retention)) * 100) / 100
  let s = cache.get(r)
  if (!s) {
    s = DefaultScheduler({ desiredRetention: r, enableFuzz: true })
    cache.set(r, s)
  }
  return s
}

export function newCard(s: Scheduler, now: Date): StoredCard {
  // At runtime a new card already carries stabilityFast = 0; the declared type omits it.
  return { stabilityFast: 0, ...s.newCard({ now }) } as unknown as StoredCard
}

export function review(s: Scheduler, card: StoredCard, grade: Grade, now: Date) {
  const ratings = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const
  const res = s.review({ card: reviveCard(card) as never, grade: ratings[grade - 1]!, now })
  return { card: res.card as unknown as StoredCard, revlog: res.revlog }
}

/** Preview next due date for each grade (for button labels). */
export function previewIntervals(s: Scheduler, card: StoredCard, now: Date): Record<Grade, Date> {
  const out = {} as Record<Grade, Date>
  for (const p of s.preview({ card: reviveCard(card) as never, now }) as Iterable<{ grade: number; card: { dueAt: Date } }>) {
    out[p.grade as Grade] = new Date(p.card.dueAt)
  }
  return out
}

const DAY = 86_400_000

/** Probability of recall now (0..1). New cards → 0. */
export function retrievability(s: Scheduler, card: StoredCard, now: Date): number {
  if (!card.lastReviewAt || card.state === 0) return 0
  const elapsed = Math.max(0, (now.getTime() - new Date(card.lastReviewAt).getTime()) / DAY)
  const r = s.model.forgettingCurve(card as never, elapsed)
  return Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0
}

/** JSON/IndexedDB-safe: make sure Date fields are Dates (after JSON import). */
export function reviveCard(card: StoredCard): StoredCard {
  const c = { ...card }
  if (c.dueAt && !(c.dueAt instanceof Date)) c.dueAt = new Date(c.dueAt as unknown as string)
  if (c.lastReviewAt && !(c.lastReviewAt instanceof Date))
    c.lastReviewAt = new Date(c.lastReviewAt as unknown as string)
  return c
}

export function formatInterval(from: Date, to: Date): string {
  const ms = to.getTime() - from.getTime()
  const min = ms / 60_000
  if (min < 60) return `${Math.max(1, Math.round(min))}m`
  const h = min / 60
  if (h < 24) return `${Math.round(h)}h`
  const d = h / 24
  if (d < 30) return `${Math.round(d)}d`
  const mo = d / 30
  if (mo < 12) return `${Math.round(mo)}mo`
  return `${(d / 365).toFixed(1)}y`
}
