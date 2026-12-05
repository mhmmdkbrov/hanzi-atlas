import { buildDictionary } from '@/data/load'
import type { CharRecord, WordRecord } from '@/data/types'

export const WORDS: WordRecord[] = [
  { id: '你好|ni3hao3', s: '你好', t: '你好', p: 'nǐ hǎo', n: 'ni3 hao3', pos: ['e'], m: ['hello', 'hi'], f: 300, lv: { hsk2021: 1, 'hsk2-legacy': 1, hsk2025: 1 } },
  { id: '谢谢|xie4xie5', s: '谢谢', t: '謝謝', p: 'xiè xie', n: 'xie4 xie5', pos: ['v'], m: ['to thank', 'thanks'], f: 900, lv: { hsk2021: 1, 'hsk2-legacy': 1 } },
  { id: '休息|xiu1xi5', s: '休息', t: '休息', p: 'xiū xi', n: 'xiu1 xi5', pos: ['v'], m: ['rest', 'to rest'], f: 2500, lv: { hsk2021: 1, 'hsk2-legacy': 2 } },
  { id: '行|xing2', s: '行', t: '行', p: 'xíng', n: 'xing2', pos: ['v'], m: ['to walk', 'OK'], f: 270, lv: { hsk2021: 1 } },
  { id: '行|hang2', s: '行', t: '行', p: 'háng', n: 'hang2', pos: ['n'], m: ['row', 'line'], f: 271, lv: { hsk2021: 2 } },
  { id: '绿|lv4', s: '绿', t: '綠', p: 'lǜ', n: 'lv4', pos: ['a'], m: ['green'], f: 3000, lv: { hsk2021: 2 } },
  { id: '西安|xi1an1', s: '西安', t: '西安', p: 'Xī ān', n: 'xi1 an1', pos: ['ns'], m: ["Xi'an"], f: 8000, lv: { hsk2021: 3 } },
  { id: '先|xian1', s: '先', t: '先', p: 'xiān', n: 'xian1', pos: ['d'], m: ['first', 'early'], f: 500, lv: { hsk2021: 1, hsk2025: 2 } },
]

export const CHARS: CharRecord[] = [
  { c: '休', d: 'to rest', p: ['xiū'], dc: '⿰亻木', r: '亻', sc: 6, lv: { hsk2021: 1 }, st: 1, e: { type: 'ideographic', hint: 'A person 亻 leaning against a tree 木' } },
  { c: '体', d: 'body', p: ['tǐ'], dc: '⿰亻本', r: '亻', sc: 7, lv: { hsk2021: 2 }, st: 1 },
  { c: '土', d: 'earth', p: ['tǔ'], sc: 3, r: '土', lv: { hsk2021: 3 }, st: 1 },
  { c: '士', d: 'scholar', p: ['shì'], sc: 3, r: '士', lv: { hsk2021: 4 }, st: 1 },
  { c: '你', d: 'you', p: ['nǐ'], dc: '⿰亻尔', r: '亻', sc: 7, lv: { hsk2021: 1 }, st: 1 },
  { c: '好', d: 'good', p: ['hǎo', 'hào'], dc: '⿰女子', r: '女', sc: 6, lv: { hsk2021: 1 }, st: 1 },
  { c: '亻', d: 'person', p: [], sc: 2, lv: {} },
  { c: '木', d: 'tree', p: ['mù'], sc: 4, r: '木', lv: {} },
]

export const dict = () => buildDictionary(WORDS, CHARS)
