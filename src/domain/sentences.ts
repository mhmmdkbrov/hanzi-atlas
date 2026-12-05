/**
 * Selection of graded example sentences (Tatoeba subset) for practice modules.
 */
import { tokensOf, type Dictionary, type SentenceBank } from '@/data/load'
import type { SentenceRecord } from '@/data/types'

const isWordToken = (t: string) => /\p{Script=Han}/u.test(t)

export function wordTokens(s: SentenceRecord): string[] {
  return tokensOf(s).filter(isWordToken)
}

/** Share of a sentence's word tokens the learner has started (0..1). */
export function coverage(s: SentenceRecord, dict: Dictionary, startedSimp: ReadonlySet<string>): number {
  const toks = wordTokens(s)
  if (!toks.length) return 0
  let known = 0
  for (const t of toks) {
    if (startedSimp.has(t)) known++
    else if ([...t].length > 1 && [...t].every((c) => startedSimp.has(c))) known += 0.5
  }
  void dict
  return known / toks.length
}

export interface SentencePick {
  maxLevel: number
  minTokens?: number
  maxTokens?: number
  /** prefer sentences with high known-word coverage */
  started?: ReadonlySet<string>
  minCoverage?: number
}

/** Graded sentences (HSK 2021 level ≤ maxLevel), best known-coverage first, then shortest. */
export function pickSentences(bank: SentenceBank, dict: Dictionary, opt: SentencePick): SentenceRecord[] {
  const list = bank.all.filter((s) => {
    if (s.lv === 0 || s.lv > opt.maxLevel) return false
    const n = wordTokens(s).length
    return n >= (opt.minTokens ?? 2) && n <= (opt.maxTokens ?? 12)
  })
  if (!opt.started) return list
  const scored = list.map((s) => ({ s, c: coverage(s, dict, opt.started!) }))
  return scored
    .filter((x) => x.c >= (opt.minCoverage ?? 0))
    .sort((a, b) => b.c - a.c || a.s.t.length - b.s.t.length)
    .map((x) => x.s)
}

/** Simplified forms the learner has started (words and characters). */
export function startedSimplified(dict: Dictionary, startedItems: Iterable<string>): Set<string> {
  const out = new Set<string>()
  for (const id of startedItems) {
    if (id.startsWith('char:')) out.add(id.slice(5))
    else if (id.startsWith('word:')) {
      const w = dict.byId.get(id.slice(5))
      if (w) out.add(w.s)
    }
  }
  return out
}

/** Character-level diff for dictation feedback (ignores punctuation and spaces). */
export function charDiff(expected: string, answer: string): { ch: string; ok: boolean }[] {
  const clean = (x: string) => [...x].filter((c) => /\p{Script=Han}/u.test(c))
  const e = clean(expected)
  const a = clean(answer)
  // LCS for alignment
  const dp: number[][] = Array.from({ length: e.length + 1 }, () => new Array<number>(a.length + 1).fill(0))
  for (let i = e.length - 1; i >= 0; i--)
    for (let j = a.length - 1; j >= 0; j--) dp[i]![j] = e[i] === a[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
  const out: { ch: string; ok: boolean }[] = []
  let i = 0
  let j = 0
  while (i < e.length) {
    if (j < a.length && e[i] === a[j]) {
      out.push({ ch: e[i]!, ok: true })
      i++
      j++
    } else if (j < a.length && dp[i]![j + 1]! >= dp[i + 1]![j]!) j++
    else {
      out.push({ ch: e[i]!, ok: false })
      i++
    }
  }
  return out
}
