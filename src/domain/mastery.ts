/**
 * Deterministic mastery bands derived from FSRS memory state.
 * A band describes one skill of one item; skills never imply each other.
 */
import type { StoredCard } from './scheduler'

export type Band = 'new' | 'learning' | 'fragile' | 'solid' | 'mastered'

export const BAND_LABEL: Record<Band, string> = {
  new: 'Not started',
  learning: 'Learning',
  fragile: 'Fragile',
  solid: 'Solid',
  mastered: 'Mastered',
}

/** order used for sorting / weakest-first */
export const BAND_RANK: Record<Band, number> = { new: 0, learning: 1, fragile: 2, solid: 3, mastered: 4 }

/**
 * - new:      never reviewed
 * - learning: in (re)learning steps (state 1 or 3)
 * - fragile:  review state but recall probability now < 0.85, or stability < 3 days
 * - solid:    recall ≥ 0.85 and stability ≥ 3 days
 * - mastered: recall ≥ 0.9 and stability ≥ 30 days
 */
export function bandOf(card: StoredCard | undefined, r: number): Band {
  if (!card || card.state === 0 || !card.lastReviewAt) return 'new'
  if (card.state === 1 || card.state === 3) return 'learning'
  if (r >= 0.9 && card.stability >= 30) return 'mastered'
  if (r >= 0.85 && card.stability >= 3) return 'solid'
  return 'fragile'
}

/** Forgetting risk 0..1 weighted by how much was invested (stability), for "at risk" lists. */
export function forgettingRisk(card: StoredCard, r: number): number {
  if (card.state === 0) return 0
  return 1 - r
}

/** "Leech" = repeatedly forgotten. */
export function isLeech(card: StoredCard): boolean {
  return card.lapses >= 4
}
