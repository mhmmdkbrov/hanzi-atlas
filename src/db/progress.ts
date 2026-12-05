/**
 * Read-side aggregations over learner data, for the dashboard, analytics and planner.
 */
import { db, type CardRow, type Skill } from './db'
import { getSettings } from './settings'
import { getScheduler, retrievability } from '@/domain/scheduler'
import { bandOf, BAND_RANK, type Band } from '@/domain/mastery'
import { localDate } from './learning'

export interface CardWithR extends CardRow {
  r: number
  band: Band
}

export async function allCardsWithR(now = Date.now()): Promise<CardWithR[]> {
  const settings = await getSettings()
  const s = await getScheduler(settings.retention)
  const rows = await db.cards.toArray()
  const d = new Date(now)
  return rows.map((row) => {
    const r = retrievability(s, row.card, d)
    return { ...row, r, band: bandOf(row.card, r) }
  })
}

export type SkillSummary = Record<Skill, Record<Band, number> & { total: number; avgR: number }>

export function summariseSkills(cards: readonly CardWithR[]): SkillSummary {
  const skills: Skill[] = ['recognition', 'recall', 'pinyin', 'listening', 'writing', 'tone']
  const out = {} as SkillSummary
  for (const sk of skills) out[sk] = { new: 0, learning: 0, fragile: 0, solid: 0, mastered: 0, total: 0, avgR: 0 }
  const sums: Record<string, { r: number; n: number }> = {}
  for (const c of cards) {
    const o = out[c.skill]
    o[c.band]++
    o.total++
    if (c.band !== 'new') {
      const s = (sums[c.skill] ??= { r: 0, n: 0 })
      s.r += c.r
      s.n++
    }
  }
  for (const sk of skills) out[sk].avgR = sums[sk] ? sums[sk].r / sums[sk].n : 0
  return out
}

/** Item ids that have been studied (any skill reviewed at least once). */
export function startedItems(cards: readonly CardWithR[]): Set<string> {
  const s = new Set<string>()
  for (const c of cards) if (c.band !== 'new') s.add(c.itemId)
  return s
}

/** Weakest items: lowest recall across their skills, then most lapses. */
export function weakestItems(cards: readonly CardWithR[], kind: 'char' | 'word' | 'any' = 'any', limit = 12) {
  const byItem = new Map<string, { itemId: string; minR: number; lapses: number; band: Band; skill: Skill }>()
  for (const c of cards) {
    if (c.band === 'new' || (kind !== 'any' && c.kind !== kind)) continue
    const cur = byItem.get(c.itemId)
    if (!cur || c.r < cur.minR) byItem.set(c.itemId, { itemId: c.itemId, minR: c.r, lapses: Math.max(cur?.lapses ?? 0, c.card.lapses), band: c.band, skill: c.skill })
    else cur.lapses = Math.max(cur.lapses, c.card.lapses)
  }
  return [...byItem.values()]
    .filter((x) => x.minR < 0.9 || x.lapses > 0)
    .sort((a, b) => BAND_RANK[a.band] - BAND_RANK[b.band] || a.minR - b.minR || b.lapses - a.lapses)
    .slice(0, limit)
}

/** Memories that will drop below 80% recall within the next `days` but are not due yet. */
export function atRisk(cards: readonly CardWithR[], now = Date.now(), limit = 12) {
  return cards
    .filter((c) => c.band !== 'new' && c.due > now && c.r < 0.92)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
}

/** Number of reviews falling due per day for the next `days` days (index 0 = today incl. overdue). */
export function forecast(cards: readonly CardWithR[], days = 14, now = Date.now()): number[] {
  const out = new Array<number>(days).fill(0)
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  for (const c of cards) {
    if (c.band === 'new' || c.suspended) continue
    const idx = Math.max(0, Math.floor((c.due - start.getTime()) / 86_400_000))
    if (idx < days) out[idx]!++
  }
  return out
}

export async function streak(now = Date.now()): Promise<{ current: number; best: number; todayDone: boolean }> {
  const days = new Set((await db.days.toArray()).filter((d) => d.reviews > 0).map((d) => d.date))
  const today = localDate(now)
  const todayDone = days.has(today)
  let current = 0
  const d = new Date(now)
  if (!todayDone) d.setDate(d.getDate() - 1)
  while (days.has(localDate(d.getTime()))) {
    current++
    d.setDate(d.getDate() - 1)
  }
  // best streak
  const sorted = [...days].sort()
  let best = 0
  let run = 0
  let prev: number | null = null
  for (const ds of sorted) {
    const t = new Date(`${ds}T12:00:00`).getTime()
    run = prev !== null && Math.round((t - prev) / 86_400_000) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = t
  }
  return { current, best, todayDone }
}

export async function medianSecondsPerReview(sample = 200): Promise<number | undefined> {
  const rows = await db.reviews.orderBy('at').reverse().limit(sample).toArray()
  const ms = rows.map((r) => r.ms).filter((m) => m > 500 && m < 120_000).sort((a, b) => a - b)
  if (ms.length < 20) return undefined
  return ms[Math.floor(ms.length / 2)]! / 1000
}
