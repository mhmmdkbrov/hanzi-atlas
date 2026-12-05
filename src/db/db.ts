import Dexie, { type EntityTable } from 'dexie'
import type { CurriculumId } from '@/data/types'
import type { StoredCard } from '@/domain/scheduler'

export type ThemeId = 'porcelain' | 'midnight' | 'ink'
export type ItemKind = 'word' | 'char'
/** Independent skills; see ARCHITECTURE.md → Learner model. */
export type Skill = 'recognition' | 'recall' | 'pinyin' | 'listening' | 'writing' | 'tone'
export type MistakeKind =
  | 'meaning'
  | 'pinyin'
  | 'tone'
  | 'stroke-order'
  | 'wrong-character'
  | 'similar-character'
  | 'grammar'
  | 'listening'
  | 'recall-failure'

export interface Settings {
  key: 'main'
  theme: ThemeId
  curriculum: CurriculumId
  /** levels of the active curriculum the learner is studying */
  levels: number[]
  dailyNew: number
  dailyReviewLimit: number
  /** FSRS desired retention 0.80–0.97 */
  retention: number
  sessionMinutes: 15 | 30 | 60 | 90 | 120
  showPinyin: boolean
  toneColors: boolean
  script: 'simplified' | 'traditional'
  speechRate: number
  grid: 'tian' | 'mi' | 'none'
  /** skills that new items get cards for */
  skills: Skill[]
  onboarded: boolean
  storagePersistAsked?: boolean
  lastBackupAt?: number
}

export const DEFAULT_SETTINGS: Settings = {
  key: 'main',
  theme: 'porcelain',
  curriculum: 'hsk2021',
  levels: [1],
  dailyNew: 8,
  dailyReviewLimit: 200,
  retention: 0.9,
  sessionMinutes: 30,
  showPinyin: true,
  toneColors: true,
  script: 'simplified',
  speechRate: 0.8,
  grid: 'tian',
  skills: ['recognition', 'recall', 'pinyin', 'writing', 'listening'],
  onboarded: false,
}

/** One FSRS card per (item, skill). */
export interface CardRow {
  /** `${itemId}::${skill}` */
  id: string
  /** "word:<wordId>" | "char:<c>" */
  itemId: string
  kind: ItemKind
  skill: Skill
  card: StoredCard
  /** dueAt in ms, duplicated for indexing */
  due: number
  addedAt: number
  suspended?: 0 | 1
}

export interface ReviewRow {
  id?: number
  cardId: string
  itemId: string
  skill: Skill
  /** 1 Again · 2 Hard · 3 Good · 4 Easy */
  rating: 1 | 2 | 3 | 4
  at: number
  ms: number
  module: string
  /** retrievability right before the review (0-1), if the card was not new */
  r?: number
  state: number
}

export interface MistakeRow {
  id?: number
  itemId: string
  skill: Skill
  kind: MistakeKind
  module: string
  at: number
  /** e.g. what was answered instead, which stroke failed */
  detail?: string
  /** the character/word it was confused with */
  confusedWith?: string
  resolved?: 0 | 1
}

export interface NoteRow {
  itemId: string
  text: string
  updatedAt: number
}

export interface BookmarkRow {
  itemId: string
  addedAt: number
}

export interface DeckRow {
  id?: number
  name: string
  itemIds: string[]
  createdAt: number
}

export interface WritingRow {
  id?: number
  char: string
  at: number
  mode: 'trace' | 'guided' | 'recall' | 'dictation-audio' | 'dictation-meaning'
  strokes: number
  /** total mistaken stroke attempts reported by Hanzi Writer's quiz */
  mistakes: number
  /** strokes where the learner needed the hint */
  hinted: number
  ms: number
}

export interface SentenceSaveRow {
  /** Tatoeba id, or `sub:<uuid>` for subtitle lines */
  id: string
  zh: string
  en?: string
  source: string
  addedAt: number
}

export interface SubtitleTrackRow {
  id: string
  name: string
  /** associated local video file name (videos themselves are never stored) */
  videoName?: string
  lines: { start: number; end: number; text: string }[]
  addedAt: number
}

export interface DayRow {
  /** YYYY-MM-DD in local time */
  date: string
  reviews: number
  newItems: number
  ms: number
}

export class AtlasDB extends Dexie {
  settings!: EntityTable<Settings, 'key'>
  cards!: EntityTable<CardRow, 'id'>
  reviews!: EntityTable<ReviewRow, 'id'>
  mistakes!: EntityTable<MistakeRow, 'id'>
  notes!: EntityTable<NoteRow, 'itemId'>
  bookmarks!: EntityTable<BookmarkRow, 'itemId'>
  decks!: EntityTable<DeckRow, 'id'>
  writing!: EntityTable<WritingRow, 'id'>
  sentences!: EntityTable<SentenceSaveRow, 'id'>
  subtitles!: EntityTable<SubtitleTrackRow, 'id'>
  days!: EntityTable<DayRow, 'date'>

  constructor(name = 'hanzi-atlas') {
    super(name)
    this.version(1).stores({
      settings: 'key',
      cards: 'id, itemId, skill, due, kind, [skill+due]',
      reviews: '++id, cardId, itemId, skill, at',
      mistakes: '++id, itemId, kind, at, skill',
      notes: 'itemId, updatedAt',
      bookmarks: 'itemId, addedAt',
      decks: '++id, name',
      writing: '++id, char, at',
      sentences: 'id, addedAt',
      subtitles: 'id, addedAt',
      days: 'date',
    })
  }
}

export const db = new AtlasDB()

export const TABLES = [
  'settings',
  'cards',
  'reviews',
  'mistakes',
  'notes',
  'bookmarks',
  'decks',
  'writing',
  'sentences',
  'subtitles',
  'days',
] as const
