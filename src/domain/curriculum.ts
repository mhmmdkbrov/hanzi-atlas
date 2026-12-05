import type { Dictionary } from '@/data/load'
import type { CurriculumId, WordRecord } from '@/data/types'

/**
 * New-word queue for a curriculum: words of the selected levels not started yet,
 * lower level first, then more frequent first. Words whose characters are already
 * known are slightly preferred within a level (known components → cheaper to learn).
 */
export function newWordQueue(
  dict: Dictionary,
  curriculum: CurriculumId,
  levels: readonly number[],
  started: ReadonlySet<string>,
): WordRecord[] {
  const lv = new Set(levels)
  const startedChars = new Set<string>()
  for (const id of started) if (id.startsWith('char:')) startedChars.add(id.slice(5))
  const candidates = dict.words.filter((w) => {
    const l = w.lv[curriculum]
    return l !== undefined && lv.has(l) && !started.has(`word:${w.id}`)
  })
  const knownShare = (w: WordRecord) => {
    const cs = [...w.s]
    return cs.filter((c) => startedChars.has(c)).length / cs.length
  }
  return candidates.sort(
    (a, b) =>
      a.lv[curriculum]! - b.lv[curriculum]! ||
      // shorter, very common words first (characters bootstrap compounds)
      bucket(a) - bucket(b) ||
      knownShare(b) - knownShare(a) ||
      (a.f ?? 1e9) - (b.f ?? 1e9),
  )
}

function bucket(w: WordRecord): number {
  // frequency band 0..4 so that the known-share tie-breaker can act inside a band
  const f = w.f ?? 1e9
  return f < 500 ? 0 : f < 2000 ? 1 : f < 6000 ? 2 : f < 20000 ? 3 : 4
}

export interface LevelProgress {
  level: number
  total: number
  started: number
  solid: number
}

export function levelProgress(
  dict: Dictionary,
  curriculum: CurriculumId,
  started: ReadonlySet<string>,
  solidItems: ReadonlySet<string>,
): LevelProgress[] {
  const map = new Map<number, LevelProgress>()
  for (const w of dict.words) {
    const l = w.lv[curriculum]
    if (l === undefined) continue
    const p = map.get(l) ?? { level: l, total: 0, started: 0, solid: 0 }
    p.total++
    const id = `word:${w.id}`
    if (started.has(id)) p.started++
    if (solidItems.has(id)) p.solid++
    map.set(l, p)
  }
  return [...map.values()].sort((a, b) => a.level - b.level)
}
