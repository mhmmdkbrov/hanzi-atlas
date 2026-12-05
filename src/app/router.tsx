import { lazy } from 'react'
import { createHashRouter } from 'react-router'
import { Shell } from './Shell'
import { PlannedModule } from './PlannedModule'

const Dashboard = lazy(() => import('@/features/dashboard/Dashboard'))
const LearningPath = lazy(() => import('@/features/learn/LearningPath'))
const ReviewCenter = lazy(() => import('@/features/review/ReviewCenter'))
const ReviewSession = lazy(() => import('@/features/review/ReviewSession'))
const CharacterIndex = lazy(() => import('@/features/characters/CharacterIndex'))
const CharacterPage = lazy(() => import('@/features/characters/CharacterPage'))
const WritingStudio = lazy(() => import('@/features/writing/WritingStudio'))
const RadicalExplorer = lazy(() => import('@/features/radicals/RadicalExplorer'))
const VocabularyExplorer = lazy(() => import('@/features/vocabulary/VocabularyExplorer'))
const WordPage = lazy(() => import('@/features/vocabulary/WordPage'))
const Flashcards = lazy(() => import('@/features/flashcards/Flashcards'))
const PersonalDictionary = lazy(() => import('@/features/personal/PersonalDictionary'))
const PinyinTrainer = lazy(() => import('@/features/pinyin/PinyinTrainer'))
const ToneTrainer = lazy(() => import('@/features/tones/ToneTrainer'))
const ListeningLab = lazy(() => import('@/features/listening/ListeningLab'))
const SpeakingLab = lazy(() => import('@/features/speaking/SpeakingLab'))
const ReadingRoom = lazy(() => import('@/features/reading/ReadingRoom'))
const SentenceBuilder = lazy(() => import('@/features/sentence-builder/SentenceBuilder'))
const CinemaMode = lazy(() => import('@/features/cinema/CinemaMode'))
const MistakeNotebook = lazy(() => import('@/features/mistakes/MistakeNotebook'))
const ConfusionLab = lazy(() => import('@/features/confusion/ConfusionLab'))
const ExamCenter = lazy(() => import('@/features/exam/ExamCenter'))
const Games = lazy(() => import('@/features/games/Games'))
const Analytics = lazy(() => import('@/features/analytics/Analytics'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))

export const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'path', element: <LearningPath /> },
      { path: 'review', element: <ReviewCenter /> },
      { path: 'review/session', element: <ReviewSession /> },
      { path: 'characters', element: <CharacterIndex /> },
      { path: 'characters/:char', element: <CharacterPage /> },
      { path: 'writing', element: <WritingStudio /> },
      { path: 'radicals', element: <RadicalExplorer /> },
      { path: 'vocabulary', element: <VocabularyExplorer /> },
      { path: 'vocabulary/:simp', element: <WordPage /> },
      { path: 'flashcards', element: <Flashcards /> },
      { path: 'my-dictionary', element: <PersonalDictionary /> },
      { path: 'pinyin', element: <PinyinTrainer /> },
      { path: 'tones', element: <ToneTrainer /> },
      { path: 'listening', element: <ListeningLab /> },
      { path: 'speaking', element: <SpeakingLab /> },
      { path: 'reading', element: <ReadingRoom /> },
      { path: 'sentence-builder', element: <SentenceBuilder /> },
      { path: 'grammar', element: <PlannedModule id="grammar" /> },
      { path: 'conversation', element: <PlannedModule id="conversation" /> },
      { path: 'cinema', element: <CinemaMode /> },
      { path: 'mistakes', element: <MistakeNotebook /> },
      { path: 'confusion', element: <ConfusionLab /> },
      { path: 'exam', element: <ExamCenter /> },
      { path: 'games', element: <Games /> },
      { path: 'analytics', element: <Analytics /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <PlannedModule id="404" /> },
    ],
  },
])
