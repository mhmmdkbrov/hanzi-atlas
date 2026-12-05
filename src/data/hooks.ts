import { use } from 'react'
import { loadCurricula, loadDictionary, loadSentences } from './load'

/** Suspends until the dictionary is loaded (wrap in <Suspense>). */
export const useDictionary = () => use(loadDictionary())
export const useCurricula = () => use(loadCurricula())
export const useSentences = () => use(loadSentences())
