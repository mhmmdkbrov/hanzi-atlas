/**
 * Deterministic distractor / similarity selection for exercises.
 */
import type { Dictionary } from '@/data/load'
import type { CharRecord, WordRecord } from '@/data/types'
import { CONFUSABLES } from '@/data/confusables'

/** Seeded PRNG so a given session is reproducible in tests. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 1_000_000) / 1_000_000
  }
}

export function shuffle<T>(arr: readonly T[], rand: () => number = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

const componentsOf = (c: CharRecord | undefined) => (c?.dc ? [...c.dc].filter((x) => /\p{Script=Han}/u.test(x)) : [])

/**
 * Visually similar characters: curated confusable pairs first, then characters
 * sharing a component or radical with a stroke count within ±2.
 */
export function similarChars(dict: Dictionary, char: string, limit = 6): CharRecord[] {
  const out: CharRecord[] = []
  const seen = new Set([char])
  const push = (c: CharRecord | undefined) => {
    if (c && !seen.has(c.c) && Object.keys(c.lv).length) {
      seen.add(c.c)
      out.push(c)
    }
  }
  for (const p of CONFUSABLES) {
    if (p.a === char) push(dict.chars.get(p.b))
    if (p.b === char) push(dict.chars.get(p.a))
  }
  const me = dict.chars.get(char)
  if (!me) return out.slice(0, limit)
  const myParts = new Set(componentsOf(me))
  const scored: { c: CharRecord; score: number }[] = []
  for (const c of dict.chars.values()) {
    if (seen.has(c.c) || !Object.keys(c.lv).length || c.sc === undefined || me.sc === undefined) continue
    const diff = Math.abs(c.sc - me.sc)
    if (diff > 2) continue
    const shared = componentsOf(c).filter((x) => myParts.has(x)).length
    const sameRadical = c.r && c.r === me.r ? 1 : 0
    const sameShape = c.dc && me.dc && c.dc[0] === me.dc[0] ? 0.5 : 0
    const score = shared * 2 + sameRadical + sameShape - diff * 0.3
    if (shared || sameRadical) scored.push({ c, score })
  }
  scored.sort((a, b) => b.score - a.score || a.c.c.localeCompare(b.c.c))
  for (const s of scored) push(s.c)
  return out.slice(0, limit)
}

/** Words to use as wrong options for a meaning question (same POS/length preferred). */
export function wordDistractors(
  dict: Dictionary,
  target: WordRecord,
  pool: readonly WordRecord[],
  n: number,
  rand: () => number = Math.random,
): WordRecord[] {
  const meaningKey = (w: WordRecord) => (w.m[0] ?? '').toLowerCase()
  const tKey = meaningKey(target)
  const sameLen = pool.filter(
    (w) => w.s !== target.s && w.m.length && meaningKey(w) !== tKey && [...w.s].length === [...target.s].length,
  )
  const samePos = sameLen.filter((w) => w.pos.some((p) => target.pos.includes(p)))
  const base = samePos.length >= n * 2 ? samePos : sameLen.length >= n ? sameLen : pool.filter((w) => w.s !== target.s && w.m.length)
  void dict
  return shuffle(base, rand).slice(0, n)
}

/** Look-alike words for "which hanzi means X": swap one character for a similar one when possible. */
export function lookalikeWords(dict: Dictionary, target: WordRecord, pool: readonly WordRecord[], n: number, rand: () => number = Math.random) {
  const out: WordRecord[] = []
  const used = new Set([target.s])
  for (const ch of target.s) {
    for (const sim of similarChars(dict, ch, 4)) {
      const cand = dict.bySimp.get(target.s.replace(ch, sim.c))?.[0]
      if (cand && !used.has(cand.s)) {
        used.add(cand.s)
        out.push(cand)
      }
    }
  }
  for (const w of wordDistractors(dict, target, pool, n * 2, rand)) {
    if (out.length >= n) break
    if (!used.has(w.s)) {
      used.add(w.s)
      out.push(w)
    }
  }
  return shuffle(out.slice(0, n), rand)
}
