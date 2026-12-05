import { describe, expect, it } from 'vitest'
import { planSession } from './planner'
import { WORDS } from '@/test/fixtures'

describe('daily planner', () => {
  it('puts reviews first and fits new words in the remaining time', () => {
    const p = planSession({ minutes: 30, dueCount: 40, repairItems: 0, newCandidates: WORDS, dailyNew: 5, newToday: 0 })
    expect(p.blocks[0]!.kind).toBe('review')
    expect(p.blocks[0]!.count).toBe(40)
    expect(p.blocks.find((b) => b.kind === 'new')!.count).toBe(5)
    expect(p.totalMinutes).toBeLessThanOrEqual(30)
  })
  it('defers reviews that do not fit and says so', () => {
    const p = planSession({ minutes: 15, dueCount: 500, repairItems: 3, newCandidates: WORDS, dailyNew: 5, newToday: 0 })
    expect(p.deferredReviews).toBeGreaterThan(0)
    expect(p.note).toMatch(/won't fit/)
    expect(p.totalMinutes).toBeLessThanOrEqual(15)
  })
  it('respects the daily new limit', () => {
    const p = planSession({ minutes: 60, dueCount: 0, repairItems: 0, newCandidates: WORDS, dailyNew: 5, newToday: 5 })
    expect(p.blocks.find((b) => b.kind === 'new')).toBeUndefined()
  })
  it('uses measured pace when available', () => {
    const slow = planSession({ minutes: 15, dueCount: 1000, repairItems: 0, newCandidates: [], dailyNew: 0, newToday: 0, secPerReview: 20 })
    expect(slow.blocks[0]!.count).toBe(45)
  })
  it('scales to every session length', () => {
    for (const m of [15, 30, 60, 90, 120]) {
      const p = planSession({ minutes: m, dueCount: 100, repairItems: 10, newCandidates: WORDS, dailyNew: 20, newToday: 0 })
      expect(p.totalMinutes).toBeLessThanOrEqual(m)
    }
  })
})
