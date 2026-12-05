import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { dueCards, ensureCards, gradeSkill, itemSkills, localDate } from './learning'
import { exportBackup, restoreBackup, validateBackup, BackupError, clearAllData } from './backup'
import { getSettings, updateSettings } from './settings'
import { newWordQueue } from '@/domain/curriculum'
import { dict as makeDict } from '@/test/fixtures'

const DAY = 86_400_000
const T0 = new Date('2026-03-01T09:00:00Z').getTime()

beforeEach(async () => {
  await clearAllData()
})

describe('skill-specific memory', () => {
  it('tracks skills independently: recognising does not mark writing as learned', async () => {
    await gradeSkill({ itemId: 'char:休', skill: 'recognition', grade: 4, module: 'test', now: T0 })
    const skills = await itemSkills('char:休', T0 + 1000)
    expect(skills.map((s) => s.skill)).toEqual(['recognition'])
    await ensureCards('char:休', ['writing'], T0)
    const after = await itemSkills('char:休', T0 + 1000)
    expect(after.find((s) => s.skill === 'writing')!.band).toBe('new')
  })

  it('schedules with FSRS: Good on a new card goes out days, Again comes back within minutes', async () => {
    const good = await gradeSkill({ itemId: 'word:a', skill: 'recognition', grade: 3, module: 'test', now: T0 })
    const again = await gradeSkill({ itemId: 'word:b', skill: 'recognition', grade: 1, module: 'test', now: T0 })
    expect(good.due - T0).toBeGreaterThan(DAY)
    expect(again.due - T0).toBeLessThan(30 * 60_000)
  })

  it('logs reviews, daily activity and mistakes; a later correct answer resolves the mistake', async () => {
    await gradeSkill({ itemId: 'word:c', skill: 'pinyin', grade: 1, module: 'test', now: T0, mistake: { kind: 'tone', detail: 'ni2' } })
    expect(await db.reviews.count()).toBe(1)
    expect((await db.days.get(localDate(T0)))!.reviews).toBe(1)
    expect((await db.mistakes.toArray())[0]).toMatchObject({ kind: 'tone' })
    await gradeSkill({ itemId: 'word:c', skill: 'pinyin', grade: 3, module: 'test', now: T0 + 600_000 })
    expect((await db.mistakes.toArray())[0]!.resolved).toBe(1)
  })

  it('returns due cards lowest recall first', async () => {
    await gradeSkill({ itemId: 'word:x', skill: 'recognition', grade: 4, module: 'test', now: T0 })
    await gradeSkill({ itemId: 'word:y', skill: 'recognition', grade: 2, module: 'test', now: T0 })
    const due = await dueCards(T0 + 400 * DAY)
    expect(due.map((d) => d.itemId)).toEqual(['word:y', 'word:x'])
    expect(due[0]!.r).toBeLessThan(due[1]!.r)
  })
})

describe('curriculum switching', () => {
  it('keeps progress on shared words when the curriculum changes', async () => {
    const d = makeDict()
    await gradeSkill({ itemId: 'word:你好|ni3hao3', skill: 'recognition', grade: 3, module: 'test', now: T0 })
    await updateSettings({ curriculum: 'hsk2021', levels: [1] })
    const started = new Set((await db.cards.toArray()).map((c) => c.itemId))
    expect(newWordQueue(d, 'hsk2021', [1], started).map((w) => w.s)).not.toContain('你好')
    await updateSettings({ curriculum: 'hsk2-legacy', levels: [1] })
    expect((await getSettings()).curriculum).toBe('hsk2-legacy')
    expect(newWordQueue(d, 'hsk2-legacy', [1], started).map((w) => w.s)).not.toContain('你好')
    expect(await db.cards.count()).toBe(1)
  })
})

describe('backup and restore', () => {
  it('round-trips all learner data including FSRS dates', async () => {
    await gradeSkill({ itemId: 'word:z', skill: 'recall', grade: 3, module: 'test', now: T0 })
    await db.notes.put({ itemId: 'word:z', text: 'my note', updatedAt: T0 })
    await updateSettings({ theme: 'ink', dailyNew: 12 })
    const json = JSON.parse(JSON.stringify(await exportBackup()))
    await clearAllData()
    expect(await db.cards.count()).toBe(0)
    await restoreBackup(validateBackup(json))
    const card = (await db.cards.toArray())[0]!
    expect(card.card.dueAt).toBeInstanceOf(Date)
    expect((await db.notes.get('word:z'))!.text).toBe('my note')
    expect((await getSettings()).theme).toBe('ink')
    // the restored card can be reviewed again
    await gradeSkill({ itemId: 'word:z', skill: 'recall', grade: 3, module: 'test', now: T0 + 10 * DAY })
    expect(await db.reviews.count()).toBe(2)
  })
  it('rejects files that are not backups', () => {
    expect(() => validateBackup({ hello: 1 })).toThrow(BackupError)
    expect(() => validateBackup({ format: 'hanzi-atlas-backup', version: 99, tables: {} })).toThrow(/newer/)
    expect(() => validateBackup({ format: 'hanzi-atlas-backup', version: 1, tables: { evil: [] } })).toThrow(/Unknown table/)
  })
})

describe('daily new-item count', () => {
  it('counts a new word once, and not the characters introduced with it', async () => {
    await gradeSkill({ itemId: 'char:休', skill: 'writing', grade: 3, module: 'test', now: T0 })
    await gradeSkill({ itemId: 'word:休息|xiu1xi5', skill: 'recognition', grade: 3, module: 'test', now: T0 })
    await gradeSkill({ itemId: 'word:休息|xiu1xi5', skill: 'pinyin', grade: 3, module: 'test', now: T0 })
    expect((await db.days.get(localDate(T0)))!.newItems).toBe(1)
  })
})
