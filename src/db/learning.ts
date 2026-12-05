/**
 * Learner-progress repository: cards, reviews, mistakes, daily activity.
 * All writes go through here so every module records data consistently.
 */
import { db, type CardRow, type ItemKind, type MistakeKind, type Skill } from './db'
import { getScheduler, newCard, review, retrievability, type Grade } from '@/domain/scheduler'
import { bandOf, type Band } from '@/domain/mastery'
import { getSettings } from './settings'

export const wordItem = (wordId: string) => `word:${wordId}`
export const charItem = (c: string) => `char:${c}`
export const cardId = (itemId: string, skill: Skill) => `${itemId}::${skill}`

export function parseItem(itemId: string): { kind: ItemKind; key: string } {
  const i = itemId.indexOf(':')
  return { kind: itemId.slice(0, i) as ItemKind, key: itemId.slice(i + 1) }
}

/** Skills that make sense for a kind of item. */
export function skillsFor(kind: ItemKind, enabled: readonly Skill[]): Skill[] {
  const valid: Record<ItemKind, Skill[]> = {
    word: ['recognition', 'recall', 'pinyin', 'listening', 'tone'],
    char: ['recognition', 'recall', 'pinyin', 'writing'],
  }
  return valid[kind].filter((s) => enabled.includes(s))
}

export function localDate(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Create FSRS cards for an item's skills if missing. Returns created card ids. */
export async function ensureCards(itemId: string, skills: readonly Skill[], now = Date.now()): Promise<string[]> {
  const { kind } = parseItem(itemId)
  const settings = await getSettings()
  const s = await getScheduler(settings.retention)
  const created: string[] = []
  await db.transaction('rw', db.cards, async () => {
    for (const skill of skills) {
      const id = cardId(itemId, skill)
      if (await db.cards.get(id)) continue
      const card = newCard(s, new Date(now))
      await db.cards.add({ id, itemId, kind, skill, card, due: now, addedAt: now })
      created.push(id)
    }
  })
  return created
}

export interface GradeInput {
  itemId: string
  skill: Skill
  grade: Grade
  module: string
  ms?: number
  now?: number
  mistake?: { kind: MistakeKind; detail?: string; confusedWith?: string }
}

/** Review (or first-learn) one skill card. Creates the card if needed. */
export async function gradeSkill(input: GradeInput): Promise<CardRow> {
  const now = input.now ?? Date.now()
  const settings = await getSettings()
  const s = await getScheduler(settings.retention)
  const id = cardId(input.itemId, input.skill)
  const { kind } = parseItem(input.itemId)

  return db.transaction('rw', [db.cards, db.reviews, db.mistakes, db.days], async () => {
    const existing = await db.cards.get(id)
    const wasNew = !existing || existing.card.state === 0
    const base = existing?.card ?? newCard(s, new Date(now))
    const r = wasNew ? undefined : retrievability(s, base, new Date(now))
    const res = review(s, base, input.grade, new Date(now))
    const row: CardRow = {
      id,
      itemId: input.itemId,
      kind,
      skill: input.skill,
      card: res.card,
      due: new Date(res.card.dueAt).getTime(),
      addedAt: existing?.addedAt ?? now,
    }
    await db.cards.put(row)
    await db.reviews.add({
      cardId: id,
      itemId: input.itemId,
      skill: input.skill,
      rating: input.grade,
      at: now,
      ms: Math.min(input.ms ?? 0, 5 * 60_000),
      module: input.module,
      state: base.state,
      ...(r !== undefined ? { r } : {}),
    })
    // A correct recall resolves earlier open mistakes for this item + skill.
    if (input.grade >= 3) {
      await db.mistakes
        .where('itemId')
        .equals(input.itemId)
        .filter((m) => m.skill === input.skill && !m.resolved)
        .modify({ resolved: 1 })
    }
    if (input.mistake) {
      await db.mistakes.add({
        itemId: input.itemId,
        skill: input.skill,
        kind: input.mistake.kind,
        module: input.module,
        at: now,
        ...(input.mistake.detail ? { detail: input.mistake.detail } : {}),
        ...(input.mistake.confusedWith ? { confusedWith: input.mistake.confusedWith } : {}),
      })
    }
    const date = localDate(now)
    const day = (await db.days.get(date)) ?? { date, reviews: 0, newItems: 0, ms: 0 }
    day.reviews += 1
    day.ms += Math.min(input.ms ?? 0, 5 * 60_000)
    // the daily new-item goal counts words only (characters are introduced inside words)
    if (wasNew && kind === 'word' && !(await hadOtherCards(input.itemId, id))) day.newItems += 1
    await db.days.put(day)
    return row
  })
}

async function hadOtherCards(itemId: string, exceptId: string): Promise<boolean> {
  const rows = await db.cards.where('itemId').equals(itemId).toArray()
  return rows.some((c) => c.id !== exceptId && c.card.state !== 0)
}

export async function recordMistake(input: {
  itemId: string
  skill: Skill
  kind: MistakeKind
  module: string
  detail?: string
  confusedWith?: string
}) {
  await db.mistakes.add({ ...input, at: Date.now() })
}

export interface SkillState {
  skill: Skill
  band: Band
  r: number
  card?: CardRow
}

export async function itemSkills(itemId: string, now = Date.now()): Promise<SkillState[]> {
  const settings = await getSettings()
  const s = await getScheduler(settings.retention)
  const rows = await db.cards.where('itemId').equals(itemId).toArray()
  return rows.map((row) => {
    const r = retrievability(s, row.card, new Date(now))
    return { skill: row.skill, band: bandOf(row.card, r), r, card: row }
  })
}

/**
 * Cards due now (excluding never-reviewed ones). Prioritised by lowest recall
 * probability first, so the most at-risk memories are reviewed before the limit is hit.
 */
export async function dueCards(now = Date.now(), limit = 500): Promise<(CardRow & { r: number })[]> {
  const settings = await getSettings()
  const s = await getScheduler(settings.retention)
  const rows = await db.cards.where('due').belowOrEqual(now).toArray()
  return rows
    .filter((row) => row.card.state !== 0 && !row.suspended)
    .map((row) => ({ ...row, r: retrievability(s, row.card, new Date(now)) }))
    .sort((a, b) => a.r - b.r || a.due - b.due)
    .slice(0, limit)
}
