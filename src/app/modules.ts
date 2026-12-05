import {
  BarChart3,
  BookOpen,
  Clapperboard,
  Compass,
  Ear,
  FileQuestion,
  Gamepad2,
  Grid3x3,
  Home,
  Layers,
  LibraryBig,
  ListChecks,
  MessagesSquare,
  Mic,
  Music,
  NotebookPen,
  PenLine,
  Puzzle,
  Repeat,
  Scale,
  Search,
  Settings,
  Shapes,
  SpellCheck,
  type LucideIcon,
} from 'lucide-react'

/**
 * Module registry. `status` is shown in navigation and kept honest:
 *  - ready:   implemented and tested
 *  - partial: usable, with documented gaps
 *  - planned: not built yet (the page explains what is missing and why)
 */
export type ModuleStatus = 'ready' | 'partial' | 'planned'

export interface ModuleDef {
  id: string
  path: string
  label: string
  zh: string
  icon: LucideIcon
  status: ModuleStatus
  blurb: string
}

export interface ModuleGroup {
  id: string
  label: string
  modules: ModuleDef[]
}

export const GROUPS: ModuleGroup[] = [
  {
    id: 'today',
    label: 'Today',
    modules: [
      { id: 'dashboard', path: '/', label: 'Dashboard', zh: '今日', icon: Home, status: 'ready', blurb: 'What to learn and review today.' },
      { id: 'path', path: '/path', label: 'Learning Path', zh: '学习路径', icon: Compass, status: 'ready', blurb: 'New characters and words, step by step.' },
      { id: 'review', path: '/review', label: 'Review Center', zh: '复习', icon: Repeat, status: 'ready', blurb: 'Due reviews across every skill, scheduled by FSRS.' },
    ],
  },
  {
    id: 'characters',
    label: 'Characters',
    modules: [
      { id: 'characters', path: '/characters', label: 'Character Lab', zh: '汉字', icon: Shapes, status: 'ready', blurb: 'Components, stroke order, words and mastery for each character.' },
      { id: 'writing', path: '/writing', label: 'Writing Studio', zh: '书写', icon: PenLine, status: 'ready', blurb: 'Stroke-order animation, tracing and handwriting from memory.' },
      { id: 'radicals', path: '/radicals', label: 'Radical Explorer', zh: '部首', icon: Grid3x3, status: 'ready', blurb: 'Browse characters by radical and stroke count.' },
    ],
  },
  {
    id: 'words',
    label: 'Vocabulary',
    modules: [
      { id: 'vocabulary', path: '/vocabulary', label: 'Vocabulary Explorer', zh: '词汇', icon: Search, status: 'ready', blurb: 'Search by hanzi, pinyin, English, radical or strokes.' },
      { id: 'flashcards', path: '/flashcards', label: 'Smart Flashcards', zh: '闪卡', icon: Layers, status: 'partial', blurb: 'Practise specific card types and custom decks.' },
      { id: 'my-dictionary', path: '/my-dictionary', label: 'Personal Dictionary', zh: '我的词典', icon: LibraryBig, status: 'ready', blurb: 'Your bookmarks, notes and saved sentences.' },
    ],
  },
  {
    id: 'sound',
    label: 'Sound',
    modules: [
      { id: 'pinyin', path: '/pinyin', label: 'Pinyin Trainer', zh: '拼音', icon: SpellCheck, status: 'ready', blurb: 'Interactive chart and spelling drills.' },
      { id: 'tones', path: '/tones', label: 'Tone Trainer', zh: '声调', icon: Music, status: 'ready', blurb: 'Tone contours, pairs, sandhi and identification drills.' },
      { id: 'listening', path: '/listening', label: 'Listening Lab', zh: '听力', icon: Ear, status: 'ready', blurb: 'Dictation and comprehension with sentence audio.' },
      { id: 'speaking', path: '/speaking', label: 'Speaking Lab', zh: '口语', icon: Mic, status: 'partial', blurb: 'Shadowing, recording and playback.' },
    ],
  },
  {
    id: 'language',
    label: 'Language',
    modules: [
      { id: 'reading', path: '/reading', label: 'Reading Room', zh: '阅读', icon: BookOpen, status: 'partial', blurb: 'Graded sentence reading with vocabulary coverage.' },
      { id: 'sentence-builder', path: '/sentence-builder', label: 'Sentence Builder', zh: '造句', icon: Puzzle, status: 'ready', blurb: 'Rebuild real sentences from shuffled words.' },
      { id: 'grammar', path: '/grammar', label: 'Grammar Lab', zh: '语法', icon: ListChecks, status: 'planned', blurb: 'Structured HSK grammar lessons.' },
      { id: 'conversation', path: '/conversation', label: 'Conversation Studio', zh: '会话', icon: MessagesSquare, status: 'planned', blurb: 'Situational dialogues.' },
    ],
  },
  {
    id: 'immersion',
    label: 'Immersion',
    modules: [
      { id: 'cinema', path: '/cinema', label: 'Cinema Mode', zh: '影院', icon: Clapperboard, status: 'ready', blurb: 'Search phrases in your own subtitle files and videos.' },
    ],
  },
  {
    id: 'repair',
    label: 'Repair',
    modules: [
      { id: 'mistakes', path: '/mistakes', label: 'Mistake Notebook', zh: '错题本', icon: NotebookPen, status: 'ready', blurb: 'Every error, classified, with targeted repair.' },
      { id: 'confusion', path: '/confusion', label: 'Confusion Lab', zh: '辨析', icon: Scale, status: 'ready', blurb: 'Tell look-alike characters apart.' },
    ],
  },
  {
    id: 'assess',
    label: 'Assess',
    modules: [
      { id: 'exam', path: '/exam', label: 'HSK Exam Center', zh: '考试', icon: FileQuestion, status: 'partial', blurb: 'Original timed practice built from your curriculum.' },
      { id: 'games', path: '/games', label: 'Games', zh: '游戏', icon: Gamepad2, status: 'partial', blurb: 'Short challenges tied to your learning history.' },
      { id: 'analytics', path: '/analytics', label: 'Analytics', zh: '统计', icon: BarChart3, status: 'ready', blurb: 'Skill-by-skill progress and retention.' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    modules: [
      { id: 'settings', path: '/settings', label: 'Settings', zh: '设置', icon: Settings, status: 'ready', blurb: 'Curriculum, themes, audio, backup and data sources.' },
    ],
  },
]

export const MODULES = GROUPS.flatMap((g) => g.modules)
export const moduleById = (id: string) => MODULES.find((m) => m.id === id)!
