import { describe, expect, it } from 'vitest'
import { parseSubtitles, searchCues, type IndexedCue } from './subtitles'

const SRT = `1
00:00:01,000 --> 00:00:02,500
<i>你好！</i>

2
00:01:02,250 --> 00:01:04,000
我不知道。
`
const VTT = `WEBVTT

00:00.500 --> 00:02.000
谢谢你。
`
const ASS = `[Script Info]
Title: test

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:03.00,0:00:05.50,Default,,0,0,0,,{\\an8}你好，世界\\N第二行
`

describe('subtitle parsing', () => {
  it('parses SRT with tags stripped', () => {
    const c = parseSubtitles('a.srt', SRT)
    expect(c).toHaveLength(2)
    expect(c[0]).toEqual({ start: 1, end: 2.5, text: '你好！' })
    expect(c[1]!.start).toBeCloseTo(62.25)
  })
  it('parses VTT without hours', () => {
    const c = parseSubtitles('a.vtt', VTT)
    expect(c[0]).toEqual({ start: 0.5, end: 2, text: '谢谢你。' })
  })
  it('parses ASS dialogue with override tags and commas in text', () => {
    const c = parseSubtitles('a.ass', ASS)
    expect(c[0]).toEqual({ start: 3, end: 5.5, text: '你好，世界 第二行' })
  })
})

const cue = (text: string, syl: string[], tones: number[]): IndexedCue => ({
  start: 0,
  end: 1,
  text,
  trackId: 't',
  idx: 0,
  han: [...text].filter((c) => /\p{Script=Han}/u.test(c)).join(''),
  syl,
  tones,
})

describe('subtitle search', () => {
  const cues = [cue('我不知道。', ['wo', 'bu', 'zhi', 'dao'], [3, 4, 1, 4]), cue('你好！', ['ni', 'hao'], [3, 3])]
  it('matches hanzi phrases ignoring punctuation', () => {
    const r = searchCues(cues, '不知道')
    expect(r.mode).toBe('hanzi')
    expect(r.matches).toHaveLength(1)
    expect(r.matches[0]).toMatchObject({ from: 1, to: 4 })
  })
  it('matches pinyin with or without tones', () => {
    expect(searchCues(cues, 'ni hao').matches).toHaveLength(1)
    expect(searchCues(cues, 'nihao').matches).toHaveLength(1)
    expect(searchCues(cues, 'bu4 zhi1').matches).toHaveLength(1)
    expect(searchCues(cues, 'bu2 zhi1').matches).toHaveLength(0)
  })
})
