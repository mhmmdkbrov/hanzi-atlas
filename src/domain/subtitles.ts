/**
 * Subtitle parsing (SRT, WebVTT, ASS/SSA) and Chinese-aware phrase search.
 * Pure functions; pinyin for lines is supplied by the caller (lazy-loaded pinyin-pro).
 */
import { parsePinyin, type Syllable } from './pinyin'
import { SYLLABLE_SET } from './search'

export interface Cue {
  start: number // seconds
  end: number
  text: string
}

function ts(h: string, m: string, s: string, frac: string): number {
  const f = frac ? Number(`0.${frac}`) : 0
  return Number(h || 0) * 3600 + Number(m) * 60 + Number(s) + f
}

const cleanText = (t: string) =>
  t
    .replace(/<[^>]+>/g, '') // html / vtt tags
    .replace(/\{[^}]*\}/g, '') // ASS override tags
    .replace(/\\[Nn]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export function parseSrtOrVtt(src: string): Cue[] {
  const text = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const blocks = text.split(/\n{2,}/)
  const cues: Cue[] = []
  const re = /(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/
  for (const b of blocks) {
    const lines = b.split('\n')
    const i = lines.findIndex((l) => re.test(l))
    if (i === -1) continue
    const m = re.exec(lines[i]!)!
    const body = cleanText(lines.slice(i + 1).join(' '))
    if (!body) continue
    cues.push({ start: ts(m[1] ?? '0', m[2]!, m[3]!, m[4]!), end: ts(m[5] ?? '0', m[6]!, m[7]!, m[8]!), text: body })
  }
  return cues
}

export function parseAss(src: string): Cue[] {
  const lines = src.replace(/^﻿/, '').split(/\r?\n/)
  let format: string[] = []
  let inEvents = false
  const cues: Cue[] = []
  for (const line of lines) {
    if (/^\[events\]/i.test(line.trim())) {
      inEvents = true
      continue
    }
    if (/^\[.+\]/.test(line.trim())) inEvents = false
    if (!inEvents) continue
    if (/^format:/i.test(line)) format = line.slice(7).split(',').map((x) => x.trim().toLowerCase())
    else if (/^dialogue:/i.test(line) && format.length) {
      const parts = line.slice(9).split(',')
      const get = (k: string) => parts[format.indexOf(k)]?.trim() ?? ''
      const textIdx = format.indexOf('text')
      const raw = parts.slice(textIdx).join(',')
      const t = (v: string) => {
        const m = /(\d+):(\d{2}):(\d{2})[.](\d{1,3})/.exec(v)
        return m ? ts(m[1]!, m[2]!, m[3]!, m[4]!) : 0
      }
      const body = cleanText(raw)
      if (body) cues.push({ start: t(get('start')), end: t(get('end')), text: body })
    }
  }
  return cues
}

export function parseSubtitles(fileName: string, src: string): Cue[] {
  const cues = /\.(ass|ssa)$/i.test(fileName) ? parseAss(src) : parseSrtOrVtt(src)
  return cues.sort((a, b) => a.start - b.start)
}

export interface IndexedCue extends Cue {
  trackId: string
  idx: number
  /** toneless pinyin syllables of Han characters, aligned 1:1 with `han` */
  syl: string[]
  /** numeric tones aligned with syl */
  tones: number[]
  /** Han characters of the line (punctuation removed) */
  han: string
}

export type SearchMode = 'hanzi' | 'pinyin'

export interface CueMatch {
  cue: IndexedCue
  /** character range in cue.han */
  from: number
  to: number
}

/** Search indexed cues for a hanzi phrase or a pinyin syllable sequence. */
export function searchCues(cues: readonly IndexedCue[], query: string): { mode: SearchMode; matches: CueMatch[] } {
  const q = query.trim()
  if (/\p{Script=Han}/u.test(q)) {
    const needle = [...q].filter((c) => /\p{Script=Han}/u.test(c)).join('')
    const out: CueMatch[] = []
    for (const c of cues) {
      const i = c.han.indexOf(needle)
      if (i >= 0) out.push({ cue: c, from: [...c.han.slice(0, i)].length, to: [...c.han.slice(0, i)].length + [...needle].length })
    }
    return { mode: 'hanzi', matches: out }
  }
  const syls: Syllable[] | null = parsePinyin(q, SYLLABLE_SET)
  if (!syls) return { mode: 'pinyin', matches: [] }
  const out: CueMatch[] = []
  for (const c of cues) {
    outer: for (let i = 0; i + syls.length <= c.syl.length; i++) {
      for (let k = 0; k < syls.length; k++) {
        const s = syls[k]!
        if (c.syl[i + k] !== s.base) continue outer
        if (s.tone !== undefined && c.tones[i + k] !== s.tone) continue outer
      }
      out.push({ cue: c, from: i, to: i + syls.length })
      break
    }
  }
  return { mode: 'pinyin', matches: out }
}

export function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s).padStart(2, '0')}`
}
