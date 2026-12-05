import { useMemo, useState } from 'react'
import { audio } from '@/audio/speech'
import { RecorderControls } from '@/audio/Recorder'
import { useDictionary } from '@/data/hooks'
import { curriculumWords } from '@/data/load'
import type { WordRecord } from '@/data/types'
import { gradeSkill, wordItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { rng, shuffle } from '@/domain/distractors'
import { tonesOf, type Tone } from '@/domain/pinyin'
import { AudioButton, Hanzi, Pinyin, useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, Notice, PageHeader, SectionTitle, Segmented, Tag } from '@/design/ui'

/** Chao tone letters (1–5 pitch scale), standard description of Mandarin citation tones. */
const CONTOURS: { tone: Tone; name: string; chao: string; points: [number, number][]; example: string; desc: string }[] = [
  { tone: 1, name: 'First · high level', chao: '55', points: [[0, 5], [1, 5]], example: '妈 mā', desc: 'High and steady.' },
  { tone: 2, name: 'Second · rising', chao: '35', points: [[0, 3], [1, 5]], example: '麻 má', desc: 'From mid to high, like a question “what?”.' },
  { tone: 3, name: 'Third · low (dipping)', chao: '214', points: [[0, 2], [0.5, 1], [1, 4]], example: '马 mǎ', desc: 'Low; full dip-and-rise mainly when said alone or at the end. Before another syllable it is usually a low “half third” (21).' },
  { tone: 4, name: 'Fourth · falling', chao: '51', points: [[0, 5], [1, 1]], example: '骂 mà', desc: 'Sharp fall from high to low.' },
  { tone: 5, name: 'Neutral', chao: 'short', points: [[0.35, 3], [0.65, 3]], example: '吗 ma', desc: 'Short and light; its pitch depends on the preceding tone.' },
]

const TONE_VAR = ['', 'var(--tone-1)', 'var(--tone-2)', 'var(--tone-3)', 'var(--tone-4)', 'var(--tone-5)']

function Contour({ tone, size = 120 }: { tone: (typeof CONTOURS)[number]; size?: number }) {
  const h = size * 0.75
  const pts = tone.points.map(([x, y]) => `${12 + x * (size - 24)},${h - 8 - ((y - 1) / 4) * (h - 16)}`).join(' ')
  return (
    <svg width={size} height={h} viewBox={`0 0 ${size} ${h}`} aria-label={`Pitch contour ${tone.chao}`} role="img">
      {[1, 2, 3, 4, 5].map((l) => (
        <line key={l} x1={8} x2={size - 8} y1={h - 8 - ((l - 1) / 4) * (h - 16)} y2={h - 8 - ((l - 1) / 4) * (h - 16)} stroke="var(--line)" strokeWidth={1} />
      ))}
      <polyline points={pts} fill="none" stroke={TONE_VAR[tone.tone]} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function ToneTrainer() {
  const audioOk = useAudioAvailable()
  return (
    <>
      <PageHeader title="Tone Trainer" zh="声调" lead="Pitch contours, tone pairs and sandhi rules, with identification drills built from your curriculum words." />
      <section className="mb-12">
        <SectionTitle>The tones</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CONTOURS.map((t) => (
            <Card key={t.tone} className="p-4">
              <Contour tone={t} />
              <p className="mt-2 text-sm font-medium text-ink">{t.name}</p>
              <p className="text-xs text-ink-3">Chao value {t.chao}</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="hanzi text-lg text-ink">{t.example}</span>
                <AudioButton text={t.example.split(' ')[0]!} size="sm" />
              </div>
              <p className="mt-2 text-xs text-ink-2">{t.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mb-12 grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>Tone sandhi (tone changes in context)</SectionTitle>
          <ul className="space-y-3 text-sm text-ink-2">
            <li>
              <span className="font-medium text-ink">3 + 3 → 2 + 3.</span> 你好 is written nǐ hǎo but said like ní hǎo. Longer runs of third tones depend on phrasing.
            </li>
            <li>
              <span className="font-medium text-ink">不 bù before a 4th tone → bú.</span> 不是 bú shì, 不要 bú yào; otherwise 不 stays bù (不好 bù hǎo).
            </li>
            <li>
              <span className="font-medium text-ink">一 yī → yí before a 4th tone, yì before tones 1–3.</span> 一个 yí ge, 一天 yì tiān. It stays yī when counting, in ordinals (第一) and at the end of a word.
            </li>
            <li>
              <span className="font-medium text-ink">Half third tone.</span> Before tones 1, 2, 4 and most neutral tones, a 3rd tone is usually only its low part (21): in 很忙 hěn máng, 很 stays low and does not rise.
            </li>
          </ul>
          <p className="mt-3 text-xs text-ink-3">Dictionary pinyin in this app shows citation tones (before sandhi), as in the HSK lists.</p>
        </div>
        <div>
          <SectionTitle>Say it yourself</SectionTitle>
          <p className="mb-3 text-sm text-ink-2">Record a tone and compare it by ear with the model. Nothing is scored: speech recognition cannot reliably measure tones, so this app does not pretend to.</p>
          <RecorderControls />
        </div>
      </section>

      <section>
        <SectionTitle>Drills</SectionTitle>
        {audioOk === false ? (
          <Notice tone="warn">Tone listening drills need a Mandarin voice in your browser. See Settings → Audio.</Notice>
        ) : (
          <ToneDrill />
        )}
      </section>
    </>
  )
}

function ToneDrill() {
  const dict = useDictionary()
  const settings = useSettings()
  const [kind, setKind] = useState<'single' | 'pair'>('single')
  const [round, setRound] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState({ right: 0, total: 0 })

  const pool = useMemo(() => {
    const words = curriculumWords(dict, settings.curriculum, settings.levels.length ? settings.levels : [1])
    // pairs: exclude sandhi contexts so the heard tones equal the written ones
    const noSandhi = (w: WordRecord) => {
      const t = tonesOf(w.n)
      return !(t[0] === 3 && t[1] === 3) && !w.s.startsWith('不') && !w.s.startsWith('一') && !t.includes(5)
    }
    return {
      single: words.filter((w) => [...w.s].length === 1 && tonesOf(w.n)[0] !== 5),
      pair: words.filter((w) => [...w.s].length === 2 && noSandhi(w)),
    }
  }, [dict, settings.curriculum, settings.levels])

  const list = pool[kind]
  const w = useMemo(() => list[Math.floor(rng(round * 7919 + 1)() * list.length)], [list, round])
  const answer = w ? tonesOf(w.n).join('-') : ''
  const options = useMemo(() => {
    if (!w) return []
    if (kind === 'single') return ['1', '2', '3', '4']
    const all: string[] = []
    for (const a of [1, 2, 3, 4]) for (const b of [1, 2, 3, 4]) if (!(a === 3 && b === 3)) all.push(`${a}-${b}`)
    return shuffle(all.filter((x) => x !== answer), rng(round + 3)).slice(0, 5).concat(answer).sort()
  }, [w, kind, answer, round])

  if (!w) return <p className="text-sm text-ink-3">No suitable words in your current levels.</p>

  const play = () => void audio.speak(w.s, { rate: settings.speechRate }).catch(() => {})

  return (
    <Card className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Drill"
          value={kind}
          onChange={(k) => {
            setKind(k)
            setPicked(null)
            setRound((r) => r + 1)
          }}
          options={[
            { value: 'single', label: 'Single syllables' },
            { value: 'pair', label: 'Tone pairs' },
          ]}
        />
        <span className="text-sm text-ink-3 tabular-nums">
          {score.right}/{score.total}
        </span>
      </div>
      <div className="flex flex-col items-center gap-4">
        <Button variant="primary" size="lg" onClick={play} autoFocus>
          ▶ Play
        </Button>
        <div className="flex flex-wrap justify-center gap-2">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              disabled={picked !== null}
              onClick={async () => {
                setPicked(o)
                const ok = o === answer
                setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }))
                await gradeSkill({ itemId: wordItem(w.id), skill: 'tone', grade: ok ? 3 : 1, module: 'tone-trainer', ...(ok ? {} : { mistake: { kind: 'tone' as const, detail: `heard as ${o}` } }) })
              }}
              className={cx(
                'h-12 min-w-14 rounded-xs border px-3 font-medium tabular-nums',
                picked === null ? 'border-line bg-surface hover:border-ink' : o === answer ? 'border-jade bg-jade/10' : picked === o ? 'border-cinnabar bg-cinnabar/10' : 'border-line opacity-50',
              )}
            >
              {o.replace('-', ' + ')}
            </button>
          ))}
        </div>
        {picked !== null && (
          <div className="text-center">
            <Hanzi text={w.s} numeric={w.n} className="text-4xl" /> <Pinyin marked={w.p} numeric={w.n} className="ml-2 text-xl" />
            <p className="text-sm text-ink-3">{w.m[0]}</p>
            <div className="mt-3 flex justify-center gap-2">
              <Button size="sm" onClick={play}>
                Hear again
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setPicked(null)
                  setRound((r) => r + 1)
                }}
              >
                Next
              </Button>
            </div>
          </div>
        )}
        <p className="text-xs text-ink-3">
          Words come from your current levels. Pairs exclude 3+3, 不 and 一 combinations so the tones you hear match the written ones. <Tag>synthesized voice</Tag>
        </p>
      </div>
    </Card>
  )
}
