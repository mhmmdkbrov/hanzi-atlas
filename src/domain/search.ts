/**
 * Vocabulary search across hanzi (simplified/traditional), pinyin (marked, numeric,
 * toneless, with or without spaces), English, radical and stroke count.
 */
import type { CharRecord, WordRecord } from '@/data/types'
import { hasHan, parsePinyin, pinyinMatches, type Syllable } from './pinyin'
import { SYLLABLES } from './syllables.generated'

export const SYLLABLE_SET: ReadonlySet<string> = new Set(SYLLABLES)

export type MatchKind = 'hanzi-exact' | 'hanzi' | 'pinyin-exact' | 'pinyin' | 'english-exact' | 'english'

export interface SearchHit {
  word: WordRecord
  kind: MatchKind
  score: number
}

export interface SearchOptions {
  limit?: number
  /** only words with stroke data for all characters / etc. — filter callbacks */
  filter?: (w: WordRecord) => boolean
}

const KIND_SCORE: Record<MatchKind, number> = {
  'hanzi-exact': 100,
  'pinyin-exact': 90,
  'english-exact': 85,
  hanzi: 70,
  pinyin: 60,
  english: 50,
}

/** Parse query as pinyin, or null. */
export function queryAsPinyin(q: string): Syllable[] | null {
  if (!/^[\sa-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüv:'’\-1-5]+$/.test(q)) return null
  return parsePinyin(q, SYLLABLE_SET, { allowPrefixAtEnd: true })
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function searchWords(words: readonly WordRecord[], rawQuery: string, opts: SearchOptions = {}): SearchHit[] {
  const q = rawQuery.trim()
  if (!q) return []
  const limit = opts.limit ?? 200
  const hits = new Map<string, SearchHit>()
  const add = (w: WordRecord, kind: MatchKind, bonus = 0) => {
    if (opts.filter && !opts.filter(w)) return
    // frequency bonus: common words first within a match kind
    const freqBonus = w.f ? Math.max(0, 10 - Math.log10(w.f) * 2) : 0
    const score = KIND_SCORE[kind] + bonus + freqBonus
    const prev = hits.get(w.id)
    if (!prev || prev.score < score) hits.set(w.id, { word: w, kind, score })
  }

  if (hasHan(q)) {
    for (const w of words) {
      if (w.s === q || w.t === q) add(w, 'hanzi-exact')
      else if (w.s.includes(q) || w.t.includes(q) || w.v?.some((v) => v.includes(q)))
        add(w, 'hanzi', w.s.startsWith(q) ? 5 : 0)
    }
  } else {
    const syls = queryAsPinyin(q)
    if (syls) {
      for (const w of words) {
        if (pinyinMatches(syls, w.n, false)) add(w, 'pinyin-exact')
        else if (pinyinMatches(syls, w.n, true)) add(w, 'pinyin', -w.n.split(' ').length)
      }
    }
    if (/[a-z]/i.test(q) && q.length >= 2) {
      const needle = q.toLowerCase()
      const wordRe = new RegExp(`(^|[^a-z])${escapeRe(needle)}([^a-z]|$)`, 'i')
      for (const w of words) {
        let best: MatchKind | null = null
        let bonus = 0
        for (const m of w.m) {
          const ml = m.toLowerCase().replace(/^to /, '')
          if (ml === needle || m.toLowerCase() === needle) {
            best = 'english-exact'
            break
          }
          if (wordRe.test(m)) {
            best = 'english'
            bonus = Math.max(bonus, 8 - Math.min(8, m.length / 6))
          }
        }
        if (best) add(w, best, bonus)
      }
    }
  }
  return [...hits.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}

/** Characters by radical and/or stroke count. */
export function filterChars(
  chars: Iterable<CharRecord>,
  f: { radical?: string; strokes?: number; inCurriculumOnly?: boolean },
): CharRecord[] {
  const out: CharRecord[] = []
  for (const c of chars) {
    if (f.inCurriculumOnly && !Object.keys(c.lv).length) continue
    if (f.radical && c.r !== f.radical) continue
    if (f.strokes !== undefined && c.sc !== f.strokes) continue
    out.push(c)
  }
  return out.sort((a, b) => (a.sc ?? 99) - (b.sc ?? 99) || a.c.localeCompare(b.c))
}
