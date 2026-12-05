import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { RecorderControls } from '@/audio/Recorder'
import { audio } from '@/audio/speech'
import { useDictionary, useSentences } from '@/data/hooks'
import { zhOf } from '@/data/load'
import { db } from '@/db/db'
import { useSettings } from '@/db/settings'
import { rng } from '@/domain/distractors'
import { charDiff, pickSentences, startedSimplified } from '@/domain/sentences'
import { AudioButton, useAudioAvailable } from '@/design/chinese'
import { Button, Card, cx, Notice, PageHeader, SectionTitle, Segmented, Spinner, Tag, Toggle } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'

/** Original practice prompts written for Hanzi Atlas (beginner / elementary). */
const QUESTIONS: { q: string; py: string; en: string; pattern: string; level: 1 | 2 }[] = [
  { q: '你叫什么名字？', py: 'Nǐ jiào shénme míngzi?', en: 'What is your name?', pattern: '我叫……。', level: 1 },
  { q: '你是哪国人？', py: 'Nǐ shì nǎ guó rén?', en: 'Which country are you from?', pattern: '我是……人。', level: 1 },
  { q: '你今年多大？', py: 'Nǐ jīnnián duō dà?', en: 'How old are you this year?', pattern: '我今年……岁。', level: 1 },
  { q: '你家有几口人？', py: 'Nǐ jiā yǒu jǐ kǒu rén?', en: 'How many people are in your family?', pattern: '我家有……口人：……', level: 1 },
  { q: '你喜欢吃什么？', py: 'Nǐ xǐhuan chī shénme?', en: 'What do you like to eat?', pattern: '我喜欢吃……。', level: 1 },
  { q: '今天天气怎么样？', py: 'Jīntiān tiānqì zěnmeyàng?', en: 'How is the weather today?', pattern: '今天天气很……。', level: 1 },
  { q: '你会说汉语吗？', py: 'Nǐ huì shuō Hànyǔ ma?', en: 'Can you speak Chinese?', pattern: '我会说一点儿汉语。', level: 1 },
  { q: '你每天几点起床？', py: 'Nǐ měitiān jǐ diǎn qǐchuáng?', en: 'What time do you get up every day?', pattern: '我每天……点起床。', level: 2 },
  { q: '你周末常常做什么？', py: 'Nǐ zhōumò chángcháng zuò shénme?', en: 'What do you usually do at the weekend?', pattern: '周末我常常……。', level: 2 },
  { q: '你怎么去学校？', py: 'Nǐ zěnme qù xuéxiào?', en: 'How do you get to school?', pattern: '我坐……去学校。 / 我走路去学校。', level: 2 },
  { q: '你为什么学习汉语？', py: 'Nǐ wèi shénme xuéxí Hànyǔ?', en: 'Why do you study Chinese?', pattern: '因为……，所以我学习汉语。', level: 2 },
  { q: '你最喜欢哪个季节？为什么？', py: 'Nǐ zuì xǐhuan nǎ ge jìjié? Wèi shénme?', en: 'Which season do you like best? Why?', pattern: '我最喜欢……，因为……。', level: 2 },
]

type SR = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: ((e: { results: { 0: { transcript: string } }[] & { length: number } }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
function getRecognition(): (new () => SR) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export default function SpeakingLab() {
  const [tab, setTab] = useState<'shadow' | 'questions' | 'pictures'>('shadow')
  return (
    <>
      <PageHeader
        title="Speaking Lab"
        zh="口语"
        lead="Shadow real sentences, answer everyday questions, record yourself and compare by ear. Nothing here scores your pronunciation or tones — no validated tone-assessment engine is included."
      />
      <Segmented
        label="Activity"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'shadow', label: 'Shadowing' },
          { value: 'questions', label: 'Daily questions' },
          { value: 'pictures', label: 'Picture description' },
        ]}
      />
      <div className="mt-6">{tab === 'shadow' ? <Shadowing /> : tab === 'questions' ? <Questions /> : <Pictures />}</div>
    </>
  )
}

function Shadowing() {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const [n, setN] = useState(0)
  const started = useLiveQuery(async () => startedSimplified(dict, (await db.cards.toArray()).filter((r) => r.card.state !== 0).map((r) => r.itemId)), [dict])
  const pool = useMemo(
    () => (started ? pickSentences(bank, dict, { maxLevel: Math.max(...settings.levels, 1), minTokens: 3, maxTokens: 9, started }) : []),
    [bank, dict, started, settings.levels],
  )
  if (!started) return <Spinner />
  const s = pool[Math.floor(rng(n * 13 + 5)() * Math.min(200, pool.length))]
  if (!s) return <p className="text-sm text-ink-3">No sentences available.</p>
  const zh = zhOf(s)
  return (
    <Card className="p-6 sm:p-8">
      <ol className="mb-6 grid gap-2 text-sm text-ink-2 sm:grid-cols-3">
        <li>
          <span className="font-medium text-ink">1. Listen</span> to the model (slow first).
        </li>
        <li>
          <span className="font-medium text-ink">2. Shadow</span> — speak along, matching rhythm and tones.
        </li>
        <li>
          <span className="font-medium text-ink">3. Record</span> yourself and compare by ear.
        </li>
      </ol>
      <SentenceView s={s} size="lg" />
      {audioOk === false && <Notice tone="warn">No Mandarin voice is installed, so there is no model audio. See Settings → Audio.</Notice>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button onClick={() => void audio.speak(zh, { rate: 0.55 })}>▶ Slow model</Button>
        <Button onClick={() => void audio.speak(zh, { rate: settings.speechRate })}>▶ Normal model</Button>
        <RecorderControls />
      </div>
      <Transcriber expected={zh} />
      <div className="mt-6 flex justify-end">
        <Button variant="primary" onClick={() => setN((x) => x + 1)}>
          Next sentence
        </Button>
      </div>
    </Card>
  )
}

/** Optional browser speech recognition. Off by default (may send audio to a cloud service). */
function Transcriber({ expected }: { expected?: string }) {
  const Rec = getRecognition()
  const [enabled, setEnabled] = useState(false)
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const rec = useRef<SR | null>(null)
  if (!Rec) return <p className="mt-4 text-xs text-ink-3">Speech-to-text is not available in this browser (optional feature).</p>
  return (
    <div className="mt-6 border-t border-line pt-4">
      <Toggle
        checked={enabled}
        onChange={setEnabled}
        label="Show a speech-to-text transcript (optional)"
        hint="Uses your browser's speech recognition. In Chrome and Edge this sends your audio to the browser vendor's online service. A transcript only shows which words the recogniser heard; it is not a pronunciation or tone score."
      />
      {enabled && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant={listening ? 'danger' : 'outline'}
            onClick={() => {
              if (listening) return rec.current?.stop()
              const r = new Rec()
              r.lang = 'zh-CN'
              r.interimResults = false
              r.onresult = (e) => setText(Array.from({ length: e.results.length }, (_, i) => e.results[i]![0].transcript).join(''))
              r.onend = () => setListening(false)
              r.onerror = () => setListening(false)
              rec.current = r
              setText('')
              setListening(true)
              r.start()
            }}
          >
            {listening ? 'Stop' : 'Speak now'}
          </Button>
          {text && (
            <p className="text-lg" aria-label="Transcript">
              {expected
                ? charDiff(expected, text).map((d, i) => (
                    <span key={i} className={cx('hanzi', d.ok ? 'text-jade' : 'text-ink-3 line-through')}>
                      {d.ch}
                    </span>
                  ))
                : <span className="hanzi">{text}</span>}
              <span className="ml-2 text-xs text-ink-3">heard: “{text}”</span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Questions() {
  const settings = useSettings()
  const [i, setI] = useState(0)
  const [help, setHelp] = useState<0 | 1 | 2>(2)
  const list = QUESTIONS.filter((q) => q.level <= Math.max(2, ...settings.levels))
  const q = list[i % list.length]!
  return (
    <Card className="p-6 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tag>original practice prompt · {q.level === 1 ? 'beginner' : 'elementary'}</Tag>
        <Segmented
          label="Support"
          value={help}
          onChange={setHelp}
          options={[
            { value: 2, label: 'Full help' },
            { value: 1, label: 'Pattern only' },
            { value: 0, label: 'No help' },
          ]}
        />
      </div>
      <div className="flex items-center gap-3">
        <p lang="zh-CN" className="hanzi text-3xl text-ink">
          {q.q}
        </p>
        <AudioButton text={q.q} />
      </div>
      {help >= 2 && <p className="pinyin mt-1 text-ink-3">{q.py}</p>}
      {help >= 2 && <p className="text-sm text-ink-2">{q.en}</p>}
      {help >= 1 && (
        <p className="mt-4 text-sm text-ink-2">
          Answer pattern: <span className="hanzi text-lg text-ink">{q.pattern}</span>
        </p>
      )}
      <div className="mt-6">
        <SectionTitle>Answer aloud, then listen back</SectionTitle>
        <RecorderControls label="Record answer" />
      </div>
      <Transcriber />
      <div className="mt-6 flex justify-end">
        <Button variant="primary" onClick={() => setI((x) => x + 1)}>
          Next question
        </Button>
      </div>
    </Card>
  )
}

function Pictures() {
  return (
    <Notice>
      Picture description needs scene illustrations (homes, restaurants, streets, transport…) that are openly licensed or originally drawn for the app. None are bundled yet, so this activity is
      not available. Until then, use Daily questions with “No help”, or describe a photo of your own surroundings and record yourself.
    </Notice>
  )
}
