import { describe, expect, it } from 'vitest'
import {
  applySandhi,
  markSyllable,
  numericToMarked,
  parsePinyin,
  pinyinMatches,
  segmentPinyin,
  stripTones,
} from './pinyin'
import { SYLLABLE_SET as INV } from './search'

describe('tone marks', () => {
  it('places marks by the standard rules', () => {
    expect(markSyllable('hao', 3)).toBe('hǎo')
    expect(markSyllable('liu', 4)).toBe('liù') // iu → mark u
    expect(markSyllable('gui', 4)).toBe('guì') // ui → mark i
    expect(markSyllable('dou', 1)).toBe('dōu') // ou → mark o
    expect(markSyllable('lve', 4)).toBe('lüè')
    expect(markSyllable('nv', 3)).toBe('nǚ')
    expect(markSyllable('ma', 5)).toBe('ma')
  })
  it('converts numeric to marked, including CEDICT u:', () => {
    expect(numericToMarked('ni3 hao3')).toBe('nǐ hǎo')
    expect(numericToMarked('lu:4')).toBe('lǜ')
    expect(numericToMarked('ba4 ba5')).toBe('bà ba')
  })
  it('strips tones', () => {
    expect(stripTones('Nǐ hǎo, lǜ')).toBe('ni hao, lv')
  })
})

describe('segmentation and parsing', () => {
  it('segments unspaced pinyin with fewest syllables', () => {
    expect(segmentPinyin('nihao', INV)).toEqual(['ni', 'hao'])
    expect(segmentPinyin('xian', INV)).toEqual(['xian'])
    expect(segmentPinyin('àihào', INV)).toEqual(['ài', 'hào'])
  })
  it('uses tone marks to split ambiguous strings', () => {
    expect(segmentPinyin('xīān', INV)).toEqual(['xī', 'ān'])
  })
  it('parses marked, numeric and toneless input', () => {
    expect(parsePinyin('nǐ hǎo', INV)).toEqual([
      { base: 'ni', tone: 3 },
      { base: 'hao', tone: 3 },
    ])
    expect(parsePinyin('ni3hao3', INV)).toEqual([
      { base: 'ni', tone: 3 },
      { base: 'hao', tone: 3 },
    ])
    expect(parsePinyin('xie xie', INV)).toEqual([{ base: 'xie' }, { base: 'xie' }])
    expect(parsePinyin("xi'an", INV)).toEqual([{ base: 'xi' }, { base: 'an' }])
    expect(parsePinyin('lü4', INV)).toEqual([{ base: 'lv', tone: 4 }])
  })
  it('rejects non-pinyin', () => {
    expect(parsePinyin('hello world', INV)).toBeNull()
    expect(parsePinyin('你好', INV)).toBeNull()
  })
  it('allows an incomplete final syllable when asked', () => {
    expect(parsePinyin('nih', INV, { allowPrefixAtEnd: true })).toEqual([{ base: 'ni' }, { base: 'h' }])
  })
})

describe('matching', () => {
  it('matches with and without tones', () => {
    const q = parsePinyin('ni hao', INV)!
    expect(pinyinMatches(q, 'ni3 hao3')).toBe(true)
    expect(pinyinMatches(parsePinyin('ni3 hao3', INV)!, 'ni3 hao3')).toBe(true)
    expect(pinyinMatches(parsePinyin('ni2 hao3', INV)!, 'ni3 hao3')).toBe(false)
    expect(pinyinMatches(parsePinyin('ni', INV)!, 'ni3 hao3')).toBe(false)
    expect(pinyinMatches(parsePinyin('ni', INV)!, 'ni3 hao3', true)).toBe(true)
  })
})

describe('tone sandhi', () => {
  it('applies 3-3, 不 and 一 rules', () => {
    expect(applySandhi(['你', '好'], [3, 3])).toEqual([2, 3])
    expect(applySandhi(['不', '是'], [4, 4])).toEqual([2, 4])
    expect(applySandhi(['不', '好'], [4, 3])).toEqual([4, 3])
    expect(applySandhi(['一', '个'], [1, 4])).toEqual([2, 4])
    expect(applySandhi(['一', '天'], [1, 1])).toEqual([4, 1])
  })
})
