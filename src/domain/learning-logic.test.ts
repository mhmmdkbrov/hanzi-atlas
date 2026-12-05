import { describe, expect, it } from 'vitest'
import { dict as makeDict, WORDS } from '@/test/fixtures'
import { similarChars } from './distractors'
import { charDiff } from './sentences'
import { buildSteps, charSkills } from '@/features/learn/lesson'
import { gradeFromQuiz } from '@/features/writing/WriterBox'
import { checkPinyin } from '@/features/exercises/exercises'
import { newWordQueue } from './curriculum'
import { judge } from '@/features/sentence-builder/SentenceBuilder'
import type { SentenceRecord } from '@/data/types'

describe('lesson pipeline', () => {
  const d = makeDict()
  const w = WORDS[2]! // 休息
  const base = { skills: ['recognition', 'recall', 'pinyin', 'listening', 'writing', 'tone'] as const, audio: true, hasSentence: () => true }
  it('introduces new characters (with strokes) before the word, then checks each skill', () => {
    const steps = buildSteps(d, [w], { ...base, reviewed: new Set() })
    const types = steps.map((s) => s.type)
    expect(types.slice(0, 3)).toEqual(['char-intro', 'stroke-demo', 'trace'])
    expect(types).toContain('meaning-check')
    expect(types).toContain('pinyin-check')
    expect(types).toContain('listening-check')
    expect(types).toContain('recall-check')
    expect(types).toContain('write-recall')
    expect(types.at(-1)).toBe('sentence')
  })
  it('skips stages the learner already demonstrated', () => {
    const reviewed = new Set(['char:休::writing', `word:${w.id}::recognition`, `word:${w.id}::pinyin`, `word:${w.id}::tone`])
    const types = buildSteps(d, [w], { ...base, reviewed }).map((s) => s.type)
    expect(types).not.toContain('meaning-check')
    expect(types).not.toContain('pinyin-check')
    expect(types.filter((t) => t === 'trace')).toHaveLength(0) // 息 has no stroke data in the fixture
  })
  it('omits listening when no voice is available', () => {
    const types = buildSteps(d, [w], { ...base, audio: false, reviewed: new Set() }).map((s) => s.type)
    expect(types).not.toContain('listening-check')
  })
  it('gives single-character words no duplicate recognition card on the character', () => {
    expect(charSkills(d, '休', ['recognition', 'writing'])).toEqual(['writing', 'recognition'])
    expect(charSkills(d, '行', ['recognition', 'writing'])).toEqual(['writing'])
  })
})

describe('similar characters', () => {
  it('returns curated confusables first', () => {
    const d = makeDict()
    expect(similarChars(d, '土').map((c) => c.c)[0]).toBe('士')
    expect(similarChars(d, '休').map((c) => c.c)).toContain('体')
  })
})

describe('handwriting grade', () => {
  const r = (o: Partial<Parameters<typeof gradeFromQuiz>[0]>) => ({ char: '休', strokes: 6, totalMistakes: 0, hinted: 0, backwards: 0, revealed: 0, ms: 9000, perStroke: [], ...o })
  it('maps measured results to FSRS grades', () => {
    expect(gradeFromQuiz(r({}))).toBe(4)
    expect(gradeFromQuiz(r({ ms: 30000 }))).toBe(3)
    expect(gradeFromQuiz(r({ hinted: 1 }))).toBe(2)
    expect(gradeFromQuiz(r({ totalMistakes: 4 }))).toBe(2)
    expect(gradeFromQuiz(r({ hinted: 2 }))).toBe(1)
    expect(gradeFromQuiz(r({ revealed: 1 }))).toBe(1)
  })
})

describe('pinyin answers', () => {
  it('accepts marks, numbers, and unmarked neutral tones', () => {
    expect(checkPinyin('xiè xie', 'xie4 xie5')).toEqual({ correct: true })
    expect(checkPinyin('xie4xie5', 'xie4 xie5')).toEqual({ correct: true })
    expect(checkPinyin('xie4 xie', 'xie4 xie5')).toEqual({ correct: true })
    expect(checkPinyin('xie4 xie0', 'xie4 xie5')).toEqual({ correct: true })
  })
  it('classifies tone vs syllable errors', () => {
    expect(checkPinyin('xie3 xie5', 'xie4 xie5')).toMatchObject({ correct: false, kind: 'tone' })
    expect(checkPinyin('xue4 xie5', 'xie4 xie5')).toMatchObject({ correct: false, kind: 'pinyin' })
    expect(checkPinyin('hello', 'xie4 xie5')).toMatchObject({ correct: false, kind: 'pinyin' })
  })
})

describe('dictation diff', () => {
  it('aligns characters and ignores punctuation', () => {
    expect(charDiff('我不知道。', '我知道')).toEqual([
      { ch: '我', ok: true },
      { ch: '不', ok: false },
      { ch: '知', ok: true },
      { ch: '道', ok: true },
    ])
  })
})

describe('new-word queue', () => {
  it('orders by level then frequency and skips started words', () => {
    const d = makeDict()
    const q = newWordQueue(d, 'hsk2021', [1, 2], new Set(['word:你好|ni3hao3']))
    expect(q.map((w) => w.id)).not.toContain('你好|ni3hao3')
    expect(q.every((w, i) => i === 0 || (w.lv.hsk2021 ?? 0) >= (q[i - 1]!.lv.hsk2021 ?? 0))).toBe(true)
    expect(q[0]!.lv.hsk2021).toBe(1)
  })
})

describe('sentence builder judge', () => {
  const s = (id: number, t: string): SentenceRecord => ({ id, t, p: '', en: '', enId: 0, lv: 1 })
  const target = s(1, '我|明天|去|北京|。')
  const corpus = [target, s(2, '明天|我|去|北京|。')]
  it('accepts the original and corpus-attested alternatives only', () => {
    expect(judge(['我', '明天', '去', '北京'], target, corpus)).toBe('exact')
    expect(judge(['明天', '我', '去', '北京'], target, corpus)).toBe('alternative')
    expect(judge(['去', '我', '明天', '北京'], target, corpus)).toBe('no-match')
  })
})
