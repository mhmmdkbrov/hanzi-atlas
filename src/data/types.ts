/**
 * Shapes of the static, generated educational datasets in public/data/.
 * Shared by the build scripts (scripts/build-data.ts) and the app.
 * Keys are short on purpose: these files are downloaded by learners.
 */

export const CURRICULUM_IDS = ['hsk2-legacy', 'hsk2021', 'hsk2025'] as const
export type CurriculumId = (typeof CURRICULUM_IDS)[number]

export type LevelMap = Partial<Record<CurriculumId, number>>

/** One vocabulary record = one headword + one pronunciation. */
export interface WordRecord {
  /** canonical id: `${simplified}|${numeric pinyin without spaces}` e.g. "爱好|ai4hao4" */
  id: string
  /** simplified */
  s: string
  /** traditional (same as s when identical) */
  t: string
  /** tone-marked pinyin, syllables space-separated: "ài hào" */
  p: string
  /** canonical numeric pinyin: "ai4 hao4" (ü = v, neutral = 5) */
  n: string
  /** part-of-speech codes (complete-hsk-vocabulary / HanLP style) */
  pos: string[]
  /** English meanings (CC-CEDICT derived). Empty = definition missing. */
  m: string[]
  /** classifiers, e.g. "个[ge4]" */
  cl?: string[]
  /** frequency rank (lower = more common), if known */
  f?: number
  /** first level per curriculum where this record appears */
  lv: LevelMap
  /** true when a source listed the headword without saying which pronunciation */
  amb?: true
  /** variant forms listed by the source (e.g. 爸 for 爸爸) */
  v?: string[]
  /** usage example given by the source, e.g. "第二" for 第 */
  u?: string
}

export interface Etymology {
  type: 'ideographic' | 'pictographic' | 'pictophonetic'
  hint?: string
  phonetic?: string
  semantic?: string
}

export interface CharRecord {
  c: string
  /** short learner definition (Make Me a Hanzi) */
  d?: string
  /** tone-marked readings */
  p: string[]
  /** Ideographic Description Sequence, e.g. "⿰亻木" */
  dc?: string
  /** radical */
  r?: string
  /** reference etymology (Make Me a Hanzi / Unihan-derived), NOT verified scholarship */
  e?: Etymology
  /** stroke count from stroke data, if available */
  sc?: number
  /** first level per curriculum where the character occurs in vocabulary */
  lv: LevelMap
  /** HSK 2021 character-list level (reading) and handwriting level, if listed */
  h21?: { r: number; w?: number }
  /** stroke data file exists in /data/strokes */
  st?: 1
}

/**
 * Compact sentence record. Tokens and their pinyin are '|'-joined strings:
 *   t: "我|喜欢|喝|茶|。"   p: "wǒ|xǐ huan|hē|chá|"
 * Token pinyin comes from the dictionary when the token is an unambiguous vocabulary
 * word, otherwise from pinyin-pro (algorithmic). Punctuation has empty pinyin.
 */
export interface SentenceRecord {
  /** Tatoeba sentence id (attribution: https://tatoeba.org/sentences/show/<id>) */
  id: number
  t: string
  p: string
  en: string
  /** English Tatoeba sentence id */
  enId: number
  /** highest HSK 2021 level among its words (0 = contains words outside 2021 L1-4) */
  lv: number
}

export type CurriculumStatus = 'verified' | 'near-complete' | 'unverified'

export interface CurriculumLevelMeta {
  level: number
  /** unique canonical records new at this level in the shipped data */
  newCount: number
  /** cumulative unique canonical records (homographs / repeated senses merged) */
  cumulative: number
  /** cumulative list entries exactly as published by the source */
  entries: number
  /** official cumulative vocabulary target */
  officialCumulative: number
  charCount: number
}

export interface CurriculumMeta {
  id: CurriculumId
  name: string
  shortName: string
  /** 'standard' = proficiency standard; 'syllabus' = examination syllabus */
  kind: 'standard' | 'syllabus'
  publisher: string
  published: string
  status: CurriculumStatus
  statusNote: string
  levels: CurriculumLevelMeta[]
  source: { name: string; url: string; commit: string | null; license: string }
}

export interface CurriculaIndex {
  generatedAt: string
  curricula: CurriculumMeta[]
}

export interface ConfusablePair {
  a: string
  b: string
  /** human-written distinguishing note (factual, about shape) */
  note: string
}

export interface DataReport {
  generatedAt: string
  sources: unknown[]
  words: { total: number; missingMeaning: string[]; ambiguousPronunciation: string[] }
  curricula: Record<
    string,
    { levels: { level: number; records: number; entries: number; official: number; deviation: number }[]; duplicatesInSource: string[]; unmatched: string[] }
  >
  chars: { total: number; missingStrokeData: string[]; missingMetadata: string[] }
  sentences: { candidates: number; kept: number; wordsWithSentences: number; wordsWithoutSentences: number }
}
