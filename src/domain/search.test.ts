import { describe, expect, it } from 'vitest'
import { searchWords } from './search'
import { WORDS } from '@/test/fixtures'

const ids = (q: string) => searchWords(WORDS, q).map((h) => h.word.id)

describe('vocabulary search', () => {
  it('finds by hanzi (simplified and traditional), exact first', () => {
    expect(ids('谢谢')[0]).toBe('谢谢|xie4xie5')
    expect(ids('謝謝')[0]).toBe('谢谢|xie4xie5')
    expect(ids('休')).toContain('休息|xiu1xi5')
  })
  it('finds by pinyin with marks, numbers, or no tones, with or without spaces', () => {
    for (const q of ['nǐ hǎo', 'ni3 hao3', 'ni3hao3', 'nihao', 'ni hao']) expect(ids(q)[0]).toBe('你好|ni3hao3')
    expect(ids('xie xie')[0]).toBe('谢谢|xie4xie5')
    expect(ids('xie4xie5')[0]).toBe('谢谢|xie4xie5')
  })
  it('respects tones when given', () => {
    expect(ids('xing2')).toContain('行|xing2')
    expect(ids('xing2')).not.toContain('行|hang2')
  })
  it('handles ü as v or u:', () => {
    expect(ids('lv4')[0]).toBe('绿|lv4')
    expect(ids('lü')[0]).toBe('绿|lv4')
    expect(ids('lu:4')[0]).toBe('绿|lv4')
  })
  it("disambiguates xi'an vs xian", () => {
    expect(ids("xi'an")[0]).toBe('西安|xi1an1')
    expect(ids('xian1')[0]).toBe('先|xian1')
  })
  it('finds by English meaning, whole words only', () => {
    expect(ids('thank')).toContain('谢谢|xie4xie5')
    expect(ids('rest')[0]).toBe('休息|xiu1xi5')
    expect(ids('res')).not.toContain('休息|xiu1xi5')
  })
  it('returns nothing for empty queries', () => {
    expect(ids('   ')).toEqual([])
  })
})
