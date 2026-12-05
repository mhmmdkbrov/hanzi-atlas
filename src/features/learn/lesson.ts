/**
 * Adaptive new-item pipeline (pure, testable).
 *
 * For each new word:
 *   characters first (introduction → stroke demo → guided tracing) for characters the
 *   learner has not written before; then the word (introduction with meaning, pinyin,
 *   audio and components) and retrieval checks for each enabled skill; then writing
 *   from memory; then a contextual example sentence.
 *
 * Stages are skipped when the learner has already demonstrated the skill
 * (an existing reviewed card for that item+skill).
 */
import type { Dictionary } from '@/data/load'
import type { WordRecord } from '@/data/types'
import type { Skill } from '@/db/db'

export type Step =
  | { type: 'char-intro'; char: string }
  | { type: 'stroke-demo'; char: string }
  | { type: 'trace'; char: string }
  | { type: 'word-intro'; word: WordRecord }
  | { type: 'meaning-check'; word: WordRecord }
  | { type: 'pinyin-check'; word: WordRecord }
  | { type: 'listening-check'; word: WordRecord }
  | { type: 'recall-check'; word: WordRecord }
  | { type: 'write-recall'; char: string; word: WordRecord }
  | { type: 'sentence'; word: WordRecord }

export interface LearnerState {
  /** item+skill keys already reviewed at least once, e.g. "char:好::writing" */
  reviewed: ReadonlySet<string>
  skills: readonly Skill[]
  audio: boolean
  hasSentence: (simp: string) => boolean
}

const key = (itemId: string, skill: Skill) => `${itemId}::${skill}`

/** Character item skills: writing always; recognition only if the char is not itself a word. */
export function charSkills(dict: Dictionary, char: string, enabled: readonly Skill[]): Skill[] {
  const s: Skill[] = []
  if (enabled.includes('writing')) s.push('writing')
  if (enabled.includes('recognition') && !dict.bySimp.has(char)) s.push('recognition')
  return s
}

export function buildSteps(dict: Dictionary, words: readonly WordRecord[], st: LearnerState): Step[] {
  const steps: Step[] = []
  const charsIntroduced = new Set<string>()
  for (const w of words) {
    const newChars = [...new Set(w.s)].filter((c) => {
      const rec = dict.chars.get(c)
      return rec?.st && !charsIntroduced.has(c) && !st.reviewed.has(key(`char:${c}`, 'writing'))
    })
    const writing = st.skills.includes('writing')
    for (const c of newChars) {
      charsIntroduced.add(c)
      if ([...w.s].length > 1) steps.push({ type: 'char-intro', char: c })
      if (writing) {
        steps.push({ type: 'stroke-demo', char: c })
        steps.push({ type: 'trace', char: c })
      }
    }
    const item = `word:${w.id}`
    steps.push({ type: 'word-intro', word: w })
    const need = (s: Skill) => st.skills.includes(s) && !st.reviewed.has(key(item, s))
    if (need('recognition')) steps.push({ type: 'meaning-check', word: w })
    if (need('pinyin') || need('tone')) steps.push({ type: 'pinyin-check', word: w })
    if (need('listening') && st.audio) steps.push({ type: 'listening-check', word: w })
    if (need('recall')) steps.push({ type: 'recall-check', word: w })
    if (writing) for (const c of newChars) steps.push({ type: 'write-recall', char: c, word: w })
    if (st.hasSentence(w.s)) steps.push({ type: 'sentence', word: w })
  }
  return steps
}
