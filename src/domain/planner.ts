/**
 * Deterministic daily planner. No AI: rules over FSRS state, mistakes and goals.
 *
 * Time estimates use the learner's measured median seconds per review when
 * available, otherwise conservative defaults.
 */
import type { WordRecord } from '@/data/types'

export interface PlannerInput {
  minutes: number
  dueCount: number
  /** unresolved mistakes in the last 14 days (distinct items) */
  repairItems: number
  /** new words not started, in curriculum order */
  newCandidates: readonly WordRecord[]
  dailyNew: number
  newToday: number
  /** measured median seconds per review, if known */
  secPerReview?: number
}

export interface PlanBlock {
  kind: 'review' | 'repair' | 'new' | 'writing' | 'listening'
  title: string
  detail: string
  count: number
  minutes: number
  to: string
}

export interface Plan {
  blocks: PlanBlock[]
  totalMinutes: number
  /** reviews that do not fit in the chosen time */
  deferredReviews: number
  note?: string
}

export const DEFAULT_SEC_PER_REVIEW = 9
export const SEC_PER_NEW_WORD = 100
export const SEC_PER_REPAIR = 25

export function planSession(input: PlannerInput): Plan {
  const budget = input.minutes * 60
  const secReview = input.secPerReview && input.secPerReview > 2 ? input.secPerReview : DEFAULT_SEC_PER_REVIEW
  const blocks: PlanBlock[] = []
  let used = 0

  // 1. Reviews first — overdue memories decay fastest. Cap at 70% of the time when there
  //    is also new material, so a backlog cannot block all progress on a long session,
  //    but always take everything that fits in short sessions.
  const reviewCap = input.minutes >= 30 && input.newCandidates.length ? budget * 0.7 : budget
  const reviewsFit = Math.min(input.dueCount, Math.floor(reviewCap / secReview))
  if (reviewsFit > 0) {
    const t = reviewsFit * secReview
    used += t
    blocks.push({
      kind: 'review',
      title: 'Review due cards',
      detail: 'Lowest recall probability first, all skills mixed.',
      count: reviewsFit,
      minutes: Math.ceil(t / 60),
      to: '/review/session',
    })
  }

  // 2. Repair recent mistakes.
  const repairFit = Math.min(input.repairItems, Math.floor((budget - used) * 0.3 / SEC_PER_REPAIR))
  if (repairFit > 0) {
    const t = repairFit * SEC_PER_REPAIR
    used += t
    blocks.push({
      kind: 'repair',
      title: 'Repair recent mistakes',
      detail: 'Targeted drills for items you got wrong this fortnight.',
      count: repairFit,
      minutes: Math.ceil(t / 60),
      to: '/mistakes',
    })
  }

  // 3. New words, respecting the daily limit.
  const allowance = Math.max(0, input.dailyNew - input.newToday)
  const newFit = Math.min(allowance, input.newCandidates.length, Math.floor((budget - used) / SEC_PER_NEW_WORD))
  if (newFit > 0) {
    const t = newFit * SEC_PER_NEW_WORD
    used += t
    blocks.push({
      kind: 'new',
      title: `Learn ${newFit} new word${newFit === 1 ? '' : 's'}`,
      detail: input.newCandidates
        .slice(0, newFit)
        .map((w) => w.s)
        .join(' · '),
      count: newFit,
      minutes: Math.ceil(t / 60),
      to: '/path',
    })
  }

  // 4. Fill remaining time with skill practice.
  const left = budget - used
  if (left >= 240) {
    blocks.push({
      kind: 'listening',
      title: 'Listening & reading practice',
      detail: 'Dictation and graded sentences built from words you know.',
      count: 0,
      minutes: Math.floor(left / 60),
      to: '/listening',
    })
    used = budget
  }

  const deferredReviews = input.dueCount - reviewsFit
  let note: string | undefined
  if (deferredReviews > 0)
    note = `${deferredReviews} due review${deferredReviews === 1 ? '' : 's'} won't fit in ${input.minutes} minutes; they stay first in line tomorrow.`
  else if (allowance === 0 && input.newCandidates.length) note = 'Daily new-word limit reached — good moment to consolidate.'

  return { blocks, totalMinutes: Math.ceil(used / 60), deferredReviews, ...(note ? { note } : {}) }
}
