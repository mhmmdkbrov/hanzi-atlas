/**
 * Pinyin utilities: conversion between tone-marked and numeric pinyin,
 * syllable segmentation, and search normalisation.
 *
 * Canonical numeric form used across Hanzi Atlas:
 *   - lowercase, syllables separated by single spaces
 *   - ü written as "v"            (lǜ  -> "lv4")
 *   - neutral tone written as "5" (ma  -> "ma5")
 *   - erhua "r" kept as its own syllable "r5" (一会儿 -> "yi1 hui4 r5")
 *
 * Pure functions only; also imported by the Node data-build scripts.
 */

const MARKS: Record<string, readonly [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  v: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
}

/** marked vowel -> [base vowel ("v" for ü), tone 1-4] */
const UNMARK = new Map<string, readonly [string, number]>()
for (const [base, forms] of Object.entries(MARKS)) {
  forms.forEach((ch, idx) => UNMARK.set(ch, [base, idx + 1]))
}
// Capital forms appear at the start of proper nouns.
for (const [ch, val] of [...UNMARK]) UNMARK.set(ch.toUpperCase(), val)
// Rare marked consonant forms (m̄, ń, ň, ǹ) are normalised by NFC handling below.

export type Tone = 1 | 2 | 3 | 4 | 5

export interface Syllable {
  /** toneless base, lowercase, ü as "v" */
  base: string
  /** 1-4, 5 = neutral; undefined = tone not specified (search input) */
  tone?: Tone
}

const HAN_RE = /\p{Script=Han}/u
export function hasHan(text: string): boolean {
  return HAN_RE.test(text)
}

/** Lowercase, NFC, ü/u:/U: -> v. Does not touch tone marks other than ü's. */
function normaliseLetters(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/u:/g, 'v')
    .replace(/ü/g, 'v')
}

/** Place a tone mark on a single toneless syllable ("lv", 4) -> "lǜ". */
export function markSyllable(base: string, tone: number): string {
  const b = base.toLowerCase()
  if (tone < 1 || tone > 4) return b.replace(/v/g, 'ü')
  let idx: number
  if (b.includes('a')) idx = b.indexOf('a')
  else if (b.includes('e')) idx = b.indexOf('e')
  else if (b.includes('ou')) idx = b.indexOf('o')
  else {
    idx = -1
    for (let k = b.length - 1; k >= 0; k--) {
      if ('iouv'.includes(b[k]!)) {
        idx = k
        break
      }
    }
  }
  if (idx < 0) return b // e.g. "m", "ng", "r" with a tone: leave unmarked
  const vowel = b[idx]!
  const marked = MARKS[vowel]![tone - 1]!
  return (b.slice(0, idx) + marked + b.slice(idx + 1)).replace(/v/g, 'ü')
}

/** "ni3 hao3" | "lu:4" | "ma5" -> "nǐ hǎo" | "lǜ" | "ma" */
export function numericToMarked(numeric: string): string {
  return normaliseLetters(numeric)
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const m = /^([a-zv]+)([1-5])?$/.exec(tok)
      if (!m) return tok
      return markSyllable(m[1]!, m[2] ? Number(m[2]) : 5)
    })
    .join(' ')
}

/** Strip tone marks: "nǐ hǎo" -> "ni hao"; ü -> v. */
export function stripTones(text: string): string {
  let out = ''
  for (const ch of normaliseLetters(text)) {
    const um = UNMARK.get(ch)
    out += um ? um[0] : ch
  }
  return out
}

/**
 * Split a tone-marked or numeric syllable token (already isolated) into base+tone.
 * "hǎo" -> {base:"hao",tone:3}; "hao3" -> {hao,3}; "hao" -> {hao, undefined}
 */
export function parseSyllableToken(token: string, neutralIfUnmarked = false): Syllable {
  const t = normaliseLetters(token)
  const num = /^([a-zv]+)([0-5])$/.exec(t)
  if (num) {
    const n = Number(num[2])
    return { base: num[1]!, tone: (n === 0 ? 5 : n) as Tone }
  }
  let base = ''
  let tone: Tone | undefined
  for (const ch of t) {
    const um = UNMARK.get(ch)
    if (um) {
      base += um[0]
      tone = um[1] as Tone
    } else base += ch
  }
  if (tone === undefined && neutralIfUnmarked) tone = 5
  return { base, tone }
}

export function syllablesToNumeric(syls: readonly Syllable[]): string {
  return syls.map((s) => `${s.base}${s.tone ?? 5}`).join(' ')
}

/**
 * Segment a run of pinyin letters with no separators into syllables using a
 * known syllable inventory. Tone-marked input is supported: at most one tone
 * mark per syllable. Returns null if no segmentation exists.
 *
 * Prefers the segmentation with the fewest syllables (so "xian" -> ["xian"]),
 * and requires syllables to contain at most one tone mark (so "xīān" -> ["xī","ān"]).
 */
export function segmentPinyin(
  text: string,
  inventory: ReadonlySet<string>,
  options: { allowPrefixAtEnd?: boolean } = {},
): string[] | null {
  const s = normaliseLetters(text)
  const chars = [...s]
  const bases = chars.map((ch) => UNMARK.get(ch)?.[0] ?? ch)
  const marked = chars.map((ch) => UNMARK.has(ch))
  const n = chars.length
  const prefixSet = options.allowPrefixAtEnd ? prefixesOf(inventory) : null

  // best[i] = minimal syllable count to segment chars[i..]
  const best: number[] = new Array<number>(n + 1).fill(Infinity)
  const next: number[] = new Array<number>(n + 1).fill(-1)
  best[n] = 0
  for (let i = n - 1; i >= 0; i--) {
    let marks = 0
    let base = ''
    for (let j = i + 1; j <= Math.min(n, i + 6); j++) {
      base += bases[j - 1]
      if (marked[j - 1]) marks++
      if (marks > 1) break
      const ok =
        inventory.has(base) || (j === n && prefixSet !== null && prefixSet.has(base))
      if (ok && best[j]! + 1 < best[i]!) {
        best[i] = best[j]! + 1
        next[i] = j
      }
    }
  }
  if (!Number.isFinite(best[0])) return null
  const out: string[] = []
  for (let i = 0; i < n; i = next[i]!) out.push(chars.slice(i, next[i]!).join(''))
  return out
}

const prefixCache = new WeakMap<ReadonlySet<string>, Set<string>>()
function prefixesOf(inventory: ReadonlySet<string>): Set<string> {
  let p = prefixCache.get(inventory)
  if (!p) {
    p = new Set<string>()
    for (const syl of inventory) for (let k = 1; k <= syl.length; k++) p.add(syl.slice(0, k))
    prefixCache.set(inventory, p)
  }
  return p
}

/**
 * Parse free-form pinyin (marked, numeric, toneless, with or without spaces /
 * apostrophes) into syllables. Returns null when the text is not pinyin.
 */
export function parsePinyin(
  text: string,
  inventory: ReadonlySet<string>,
  options: { allowPrefixAtEnd?: boolean; neutralIfUnmarked?: boolean } = {},
): Syllable[] | null {
  const cleaned = normaliseLetters(text).trim()
  if (!cleaned || hasHan(cleaned)) return null
  const chunks = cleaned.split(/[\s'’\-·,.]+/).filter(Boolean)
  const out: Syllable[] = []
  for (let c = 0; c < chunks.length; c++) {
    const chunk = chunks[c]!
    const isLast = c === chunks.length - 1
    // numeric chunks like "ni3hao3" — split after each digit
    const pieces = /\d/.test(chunk) ? chunk.match(/[^\d]+\d?/g) ?? [] : [chunk]
    for (let p = 0; p < pieces.length; p++) {
      const piece = pieces[p]!
      const digit = /\d$/.test(piece) ? piece.slice(-1) : null
      const letters = digit ? piece.slice(0, -1) : piece
      if (!/^[a-zvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(letters)) return null
      const seg = segmentPinyin(letters, inventory, {
        allowPrefixAtEnd: options.allowPrefixAtEnd === true && isLast && p === pieces.length - 1,
      })
      if (!seg) return null
      seg.forEach((syl, k) => {
        const parsed = parseSyllableToken(syl, false)
        if (digit && k === seg.length - 1) {
          const d = Number(digit)
          parsed.tone = (d === 0 ? 5 : d) as Tone
        }
        if (parsed.tone === undefined && options.neutralIfUnmarked) parsed.tone = 5
        out.push(parsed)
      })
    }
  }
  return out.length ? out : null
}

/** Tone numbers of a canonical numeric string: "ni3 hao3" -> [3,3] */
export function tonesOf(numeric: string): Tone[] {
  return numeric
    .split(' ')
    .filter(Boolean)
    .map((s) => Number(s.slice(-1)) as Tone)
}

/** Base syllables of a canonical numeric string: "ni3 hao3" -> ["ni","hao"] */
export function basesOf(numeric: string): string[] {
  return numeric
    .split(' ')
    .filter(Boolean)
    .map((s) => s.replace(/[1-5]$/, ''))
}

/**
 * Does a parsed query match a word's canonical numeric pinyin?
 * Syllables must align from the start; tones are compared only where given.
 * With `prefix`, the query may be shorter than the word and its last syllable
 * may be an incomplete prefix.
 */
export function pinyinMatches(
  query: readonly Syllable[],
  numeric: string,
  prefix = false,
): boolean {
  const word = numeric.split(' ').filter(Boolean)
  if (query.length > word.length) return false
  if (!prefix && query.length !== word.length) return false
  for (let i = 0; i < query.length; i++) {
    const q = query[i]!
    const w = word[i]!
    const wBase = w.replace(/[1-5]$/, '')
    const wTone = Number(w.slice(-1))
    const last = i === query.length - 1
    if (prefix && last ? !wBase.startsWith(q.base) : wBase !== q.base) return false
    if (q.tone !== undefined && q.tone !== wTone) return false
  }
  return true
}

/**
 * Apply standard Mandarin tone sandhi for display/teaching on a sequence of
 * citation tones of ONE word or phrase. Returns surface tones.
 *  - 3-3 -> 2-3 (applied right-to-left over runs, simplified to pairwise)
 *  - 不 (bu4) before tone 4 -> bu2
 *  - 一 (yi1) before tone 4 -> yi2; before tones 1/2/3 -> yi4 (not as ordinal/final)
 * Only used where the caller knows the characters; ambiguous cases are left alone.
 */
export function applySandhi(chars: readonly string[], tones: readonly Tone[]): Tone[] {
  const out = [...tones]
  for (let i = 0; i < out.length - 1; i++) {
    const nextTone = out[i + 1]!
    if (chars[i] === '不' && tones[i] === 4 && nextTone === 4) out[i] = 2
    if (chars[i] === '一' && tones[i] === 1) {
      if (nextTone === 4) out[i] = 2
      else if (nextTone === 1 || nextTone === 2 || nextTone === 3) out[i] = 4
    }
  }
  // third-tone sandhi: a 3 followed by a 3 becomes 2 (pairwise, left to right on runs)
  for (let i = out.length - 2; i >= 0; i--) {
    if (out[i] === 3 && tones[i + 1] === 3) out[i] = 2
  }
  return out
}
