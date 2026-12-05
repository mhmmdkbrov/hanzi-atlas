/**
 * Lazy loaders for the static datasets. Each file is fetched at most once per page
 * load (and cached offline by the service worker). Use with React's `use()` inside a
 * <Suspense> boundary, or await directly.
 */
import { DATA_BASE } from '@/config/app'
import type { CharRecord, CurriculaIndex, DataReport, SentenceRecord, WordRecord, CurriculumId } from './types'

const cache = new Map<string, Promise<unknown>>()

async function fetchJson<T>(file: string): Promise<T> {
  const res = await fetch(`${DATA_BASE}${file}`)
  if (!res.ok) throw new Error(`Could not load ${file} (${res.status}). If you are offline, open this page once while online.`)
  return (await res.json()) as T
}

function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined
  if (!p) {
    p = make()
    p.catch(() => cache.delete(key)) // allow retry after a failure
    cache.set(key, p)
  }
  return p
}

export const loadCurricula = () => once('curricula', () => fetchJson<CurriculaIndex>('curricula.json'))
export const loadReport = () => once('report', () => fetchJson<DataReport>('report.json'))

export interface Dictionary {
  words: WordRecord[]
  byId: Map<string, WordRecord>
  bySimp: Map<string, WordRecord[]>
  chars: Map<string, CharRecord>
  /** words containing the character, most frequent first */
  wordsByChar: Map<string, WordRecord[]>
  /** characters whose listed radical is the key */
  charsByRadical: Map<string, CharRecord[]>
}

export const loadDictionary = () =>
  once('dictionary', async (): Promise<Dictionary> => {
    const [words, chars] = await Promise.all([
      fetchJson<WordRecord[]>('words.json'),
      fetchJson<CharRecord[]>('chars.json'),
    ])
    return buildDictionary(words, chars)
  })

export function buildDictionary(words: WordRecord[], charList: CharRecord[]): Dictionary {
  const byId = new Map<string, WordRecord>()
  const bySimp = new Map<string, WordRecord[]>()
  const wordsByChar = new Map<string, WordRecord[]>()
  for (const w of words) {
    byId.set(w.id, w)
    const list = bySimp.get(w.s)
    if (list) list.push(w)
    else bySimp.set(w.s, [w])
    for (const c of new Set(w.s)) {
      const l = wordsByChar.get(c)
      if (l) l.push(w)
      else wordsByChar.set(c, [w])
    }
  }
  const chars = new Map(charList.map((c) => [c.c, c]))
  const charsByRadical = new Map<string, CharRecord[]>()
  for (const c of charList) {
    if (!c.r || !Object.keys(c.lv).length) continue
    const l = charsByRadical.get(c.r)
    if (l) l.push(c)
    else charsByRadical.set(c.r, [c])
  }
  return { words, byId, bySimp, chars, wordsByChar, charsByRadical }
}

export interface SentenceBank {
  all: SentenceRecord[]
  /** headword (simplified) → sentences containing it as a token */
  byWord: Map<string, SentenceRecord[]>
}

export const tokensOf = (s: SentenceRecord) => s.t.split('|')
export const pinyinTokensOf = (s: SentenceRecord) => s.p.split('|')
export const zhOf = (s: SentenceRecord) => s.t.replace(/\|/g, '')

export const loadSentences = () =>
  once('sentences', async (): Promise<SentenceBank> => {
    const all = await fetchJson<SentenceRecord[]>('sentences.json')
    const byWord = new Map<string, SentenceRecord[]>()
    for (const s of all)
      for (const tok of new Set(tokensOf(s))) {
        const l = byWord.get(tok)
        if (l) l.push(s)
        else byWord.set(tok, [s])
      }
    return { all, byWord }
  })

/** Words in the given curriculum with level ≤ max level selected. */
export function curriculumWords(dict: Dictionary, curriculum: CurriculumId, levels: readonly number[]): WordRecord[] {
  const set = new Set(levels)
  return dict.words.filter((w) => {
    const l = w.lv[curriculum]
    return l !== undefined && set.has(l)
  })
}

export function curriculumChars(dict: Dictionary, curriculum: CurriculumId, levels: readonly number[]): CharRecord[] {
  const set = new Set(levels)
  const out: CharRecord[] = []
  for (const c of dict.chars.values()) {
    const l = c.lv[curriculum]
    if (l !== undefined && set.has(l)) out.push(c)
  }
  return out
}

export function strokeDataUrl(char: string) {
  return `${DATA_BASE}strokes/${encodeURIComponent(char)}.json`
}
