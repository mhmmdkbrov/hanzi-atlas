import { useMemo, useState } from 'react'
import { audio } from '@/audio/speech'
import { useDictionary } from '@/data/hooks'
import { curriculumWords } from '@/data/load'
import { recordMistake, wordItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { rng } from '@/domain/distractors'
import { markSyllable, parseSyllableToken } from '@/domain/pinyin'
import { SYLLABLE_SET } from '@/domain/search'
import { SYLLABLES } from '@/domain/syllables.generated'
import { Hanzi, Pinyin, useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, PageHeader, SectionTitle, Segmented } from '@/design/ui'
import { PinyinQuestion } from '@/features/exercises/exercises'

const INITIALS = ['', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w'] as const
const FINALS = [
  'a', 'o', 'e', 'i', 'u', 'v', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er',
  'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 've', 'van', 'vn',
] as const

function split(syl: string): [string, string] | null {
  for (const ini of [...INITIALS].sort((a, b) => b.length - a.length)) {
    if (ini && syl.startsWith(ini)) return [ini, syl.slice(ini.length)]
  }
  return ['', syl]
}

/** Minimal contrasts that commonly trouble learners. */
const CONTRASTS: { name: string; a: string; b: string }[] = [
  { name: 'zh / z', a: 'zh', b: 'z' },
  { name: 'ch / c', a: 'ch', b: 'c' },
  { name: 'sh / s', a: 'sh', b: 's' },
  { name: 'j / q', a: 'j', b: 'q' },
  { name: 'q / ch', a: 'q', b: 'ch' },
  { name: 'x / sh', a: 'x', b: 'sh' },
  { name: 'n / l', a: 'n', b: 'l' },
  { name: '-an / -ang', a: 'an', b: 'ang' },
  { name: '-en / -eng', a: 'en', b: 'eng' },
  { name: '-in / -ing', a: 'in', b: 'ing' },
]

export default function PinyinTrainer() {
  const [tab, setTab] = useState<'chart' | 'spell' | 'contrast'>('chart')
  return (
    <>
      <PageHeader title="Pinyin Trainer" zh="拼音" lead="Every Mandarin syllable in one chart, plus spelling and sound-contrast drills built from your curriculum." />
      <Segmented
        label="Section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'chart', label: 'Chart' },
          { value: 'spell', label: 'Spelling drill' },
          { value: 'contrast', label: 'Sound contrasts' },
        ]}
      />
      <div className="mt-6">{tab === 'chart' ? <Chart /> : tab === 'spell' ? <Spelling /> : <Contrasts />}</div>
    </>
  )
}

function Chart() {
  const dict = useDictionary()
  const [sel, setSel] = useState<string | null>(null)
  const set = useMemo(() => new Set(SYLLABLES), [])
  // representative characters per marked syllable (most frequent curriculum chars first)
  const byReading = useMemo(() => {
    const m = new Map<string, string[]>()
    const chars = [...dict.chars.values()].filter((c) => Object.keys(c.lv).length).sort((a, b) => (a.lv.hsk2021 ?? 9) - (b.lv.hsk2021 ?? 9))
    for (const c of chars) for (const p of c.p) m.set(p, [...(m.get(p) ?? []), c.c])
    return m
  }, [dict])
  const cells = (ini: string, fin: string) => {
    // spelling rules: y/w forms and j/q/x + ü written as u
    let syl = ini + fin
    if (!ini) syl = fin
    return set.has(syl) ? syl : null
  }
  const usedFinals = FINALS.filter((f) => INITIALS.some((i) => cells(i, f)))
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="overflow-auto rounded-xs border border-line">
        <table className="text-center text-xs">
          <thead className="sticky top-0 bg-surface-2">
            <tr>
              <th className="sticky left-0 bg-surface-2 p-1.5" />
              {usedFinals.map((f) => (
                <th key={f} className="pinyin p-1.5 font-medium text-ink-2">
                  {f.replace('v', 'ü')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {INITIALS.map((ini) => (
              <tr key={ini || '∅'} className="border-t border-line">
                <th className="pinyin sticky left-0 bg-surface-2 p-1.5 font-medium text-ink-2">{ini || '∅'}</th>
                {usedFinals.map((f) => {
                  const syl = cells(ini, f)
                  return (
                    <td key={f} className="p-0.5">
                      {syl && (
                        <button
                          type="button"
                          onClick={() => setSel(syl)}
                          className={cx('pinyin h-7 min-w-9 rounded-xs px-1 hover:bg-accent/10', sel === syl ? 'bg-ink text-bg' : 'text-ink')}
                        >
                          {syl.replace('v', 'ü')}
                        </button>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <aside>
        {sel ? (
          <Card className="sticky top-4 p-4">
            <p className="pinyin font-serif text-3xl text-ink">{sel.replace('v', 'ü')}</p>
            <p className="text-xs text-ink-3">
              initial {split(sel)?.[0] || '∅'} · final {split(sel)?.[1]?.replace('v', 'ü')}
            </p>
            <ul className="mt-4 space-y-2">
              {[1, 2, 3, 4].map((t) => {
                const m = markSyllable(sel, t)
                const chars = byReading.get(m) ?? []
                return (
                  <li key={t} className="flex items-center gap-3">
                    <span className="pinyin w-14 text-lg text-ink">{m}</span>
                    {chars.length ? (
                      <>
                        <button type="button" className="hanzi text-xl text-ink hover:text-accent" onClick={() => void audio.speak(chars[0]!).catch(() => {})} title="Play (synthesized)">
                          {chars.slice(0, 4).join(' ')}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-ink-3">no curriculum character</span>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-[11px] text-ink-3">Click characters to hear them (synthesized). Audio plays a real character, not raw pinyin, for accuracy.</p>
          </Card>
        ) : (
          <p className="text-sm text-ink-3">Select a syllable to see example characters for each tone. Syllables come from the readings in the character data ({SYLLABLES.length} total, including erhua r).</p>
        )}
      </aside>
    </div>
  )
}

function Spelling() {
  const dict = useDictionary()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const [n, setN] = useState(0)
  const [mode, setMode] = useState<'see' | 'hear'>('see')
  const words = useMemo(() => curriculumWords(dict, settings.curriculum, settings.levels), [dict, settings.curriculum, settings.levels])
  const w = words[Math.floor(rng(n * 104729 + 7)() * words.length)]
  if (!w) return null
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-between">
        <Segmented
          label="Prompt"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'see', label: 'See hanzi' },
            { value: 'hear', label: audioOk === false ? 'Hear (no voice)' : 'Hear only' },
          ]}
        />
      </div>
      <PinyinQuestion
        key={`${n}-${mode}`}
        prompt={
          mode === 'see' || audioOk === false ? (
            <div className="text-center">
              <Hanzi text={w.s} className="text-6xl" colored={false} />
              <p className="mt-1 text-sm text-ink-3">{w.m[0]}</p>
            </div>
          ) : (
            <div className="text-center">
              <Button size="lg" variant="primary" onClick={() => void audio.speak(w.s, { rate: settings.speechRate })}>
                ▶ Play word
              </Button>
              <p className="mt-2 text-sm text-ink-3">Type what you hear</p>
            </div>
          )
        }
        targetNumeric={w.n}
        onAnswer={async (v) => {
          if (!v.correct) await recordMistake({ itemId: wordItem(w.id), skill: 'pinyin', kind: v.kind, module: 'pinyin-trainer', detail: v.got })
        }}
      />
      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm text-ink-3">
          {w.s} · <Pinyin marked={w.p} numeric={w.n} />
        </span>
        <Button onClick={() => setN((x) => x + 1)}>Next word</Button>
      </div>
    </Card>
  )
}

function Contrasts() {
  const dict = useDictionary()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const [c, setC] = useState(0)
  const [round, setRound] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const contrast = CONTRASTS[c]!
  // find chars whose reading differs only by the contrast
  const pairs = useMemo(() => {
    const out: { a: { c: string; p: string }; b: { c: string; p: string } }[] = []
    const chars = [...dict.chars.values()].filter((x) => x.lv.hsk2021 !== undefined || x.lv['hsk2-legacy'] !== undefined)
    const byP = new Map<string, string>()
    for (const ch of chars) for (const p of ch.p) if (!byP.has(p)) byP.set(p, ch.c)
    const isFinal = /^(an|en|in|ang|eng|ing)$/.test(contrast.a)
    for (const [p, ch] of byP) {
      const { base, tone } = parseSyllableToken(p, true)
      let otherBase: string | null = null
      if (isFinal) {
        if (base.endsWith(contrast.a) && !base.endsWith(contrast.b)) otherBase = base.slice(0, -contrast.a.length) + contrast.b
      } else if (base.startsWith(contrast.a)) {
        // "z" must not match "zh" etc.
        const blocked = contrast.a.length === 1 && /^(zh|ch|sh)/.test(base)
        if (!blocked) otherBase = contrast.b + base.slice(contrast.a.length)
      }
      if (!otherBase || !SYLLABLE_SET.has(otherBase)) continue
      const other = markSyllable(otherBase, tone ?? 5)
      const oc = byP.get(other)
      if (oc) out.push({ a: { c: ch, p }, b: { c: oc, p: other } })
    }
    return out
  }, [dict, contrast])
  const pair = pairs[round % Math.max(1, pairs.length)]
  const target = pair ? (rng(round + 11)() < 0.5 ? pair.a : pair.b) : null
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <ul className="flex flex-wrap gap-1.5 lg:flex-col">
        {CONTRASTS.map((x, i) => (
          <li key={x.name}>
            <button
              type="button"
              onClick={() => {
                setC(i)
                setRound(0)
                setPicked(null)
              }}
              className={cx('pinyin w-full rounded-xs border px-3 py-1.5 text-left text-sm', i === c ? 'border-ink bg-ink text-bg' : 'border-line bg-surface')}
            >
              {x.name}
            </button>
          </li>
        ))}
      </ul>
      <Card className="p-6">
        {!pair || !target ? (
          <p className="text-sm text-ink-3">No minimal pairs for this contrast among curriculum characters.</p>
        ) : audioOk === false ? (
          <p className="text-sm text-ink-3">This drill needs a Mandarin voice (Settings → Audio).</p>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <SectionTitle>Which did you hear?</SectionTitle>
            <Button variant="primary" size="lg" onClick={() => void audio.speak(target.c, { rate: settings.speechRate })}>
              ▶ Play
            </Button>
            <div className="flex gap-3">
              {[pair.a, pair.b].map((o) => (
                <button
                  key={o.p}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => setPicked(o.p)}
                  className={cx(
                    'pinyin h-14 min-w-28 rounded-xs border px-4 text-xl',
                    picked === null ? 'border-line bg-surface hover:border-ink' : o.p === target.p ? 'border-jade bg-jade/10' : picked === o.p ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50',
                  )}
                >
                  {o.p}
                </button>
              ))}
            </div>
            {picked && (
              <div className="text-center">
                <p className="hanzi text-2xl text-ink">
                  {pair.a.c} {pair.a.p} · {pair.b.c} {pair.b.p}
                </p>
                <Button
                  className="mt-3"
                  onClick={() => {
                    setPicked(null)
                    setRound((r) => r + 1)
                  }}
                >
                  Next pair
                </Button>
              </div>
            )}
            <p className="text-xs text-ink-3">{pairs.length} minimal pairs found among curriculum characters for {contrast.name}.</p>
          </div>
        )}
      </Card>
    </div>
  )
}
