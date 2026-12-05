/**
 * Renders one skill card for review and reports a grade.
 * Objective skills (pinyin, tone, writing) are graded automatically from the answer;
 * subjective recall (recognition, recall, listening) is self-graded after reveal.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '@/audio/speech'
import type { Dictionary, SentenceBank } from '@/data/load'
import type { CharRecord, WordRecord } from '@/data/types'
import type { CardRow, MistakeKind, Skill } from '@/db/db'
import { parseItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { basesOf, markSyllable, tonesOf, type Tone } from '@/domain/pinyin'
import { AudioButton, Hanzi, HskBadges, Pinyin } from '@/design/chinese'
import { Button, cx, Kbd, Tag } from '@/design/ui'
import { PinyinQuestion, SelfGrade, type PinyinVerdict } from '@/features/exercises/exercises'
import { SentenceView } from '@/features/sentences/SentenceView'
import { WriterBox, gradeFromQuiz, type WriterHandle } from '@/features/writing/WriterBox'

export interface GradeEvent {
  grade: 1 | 2 | 3 | 4
  ms: number
  mistake?: { kind: MistakeKind; detail?: string; confusedWith?: string }
  writing?: { strokes: number; mistakes: number; hinted: number }
}

export const SKILL_PROMPT: Record<Skill, string> = {
  recognition: 'Recognise',
  recall: 'Recall the hanzi',
  pinyin: 'Pinyin',
  listening: 'Listen',
  writing: 'Write',
  tone: 'Tones',
}

export function ReviewCard({
  card,
  dict,
  bank,
  intervals,
  onGrade,
}: {
  card: CardRow
  dict: Dictionary
  bank: SentenceBank
  intervals?: Partial<Record<1 | 2 | 3 | 4, string>>
  onGrade: (e: GradeEvent) => void
}) {
  const { kind, key } = parseItem(card.itemId)
  const word = kind === 'word' ? dict.byId.get(key) : undefined
  const char = kind === 'char' ? dict.chars.get(key) : undefined
  if (!word && !char) return <p className="text-sm text-ink-3">This item ({card.itemId}) is no longer in the dataset. Skip it.</p>
  const props = { word, char, dict, bank, intervals, onGrade }
  switch (card.skill) {
    case 'recognition':
      return <Recognition {...props} />
    case 'recall':
      return <Recall {...props} />
    case 'listening':
      return <Listening {...props} />
    case 'pinyin':
      return <PinyinCard {...props} />
    case 'tone':
      return <ToneCard {...props} />
    case 'writing':
      return <WritingCard {...props} />
  }
}

interface P {
  word: WordRecord | undefined
  char: CharRecord | undefined
  dict: Dictionary
  bank: SentenceBank
  intervals: Partial<Record<1 | 2 | 3 | 4, string>> | undefined
  onGrade: (e: GradeEvent) => void
}

const text = (p: P) => p.word?.s ?? p.char!.c
const numeric = (p: P) => p.word?.n
const marked = (p: P) => p.word?.p ?? p.char!.p.join(', ')
const meaning = (p: P) => (p.word ? p.word.m.slice(0, 3).join('; ') : (p.char!.d ?? '')) || '(definition missing)'

function useTimer() {
  const start = useRef(Date.now())
  return () => Date.now() - start.current
}

function useSpaceToReveal(reveal: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        reveal()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reveal, enabled])
}

function Answer(p: P) {
  const ex = p.word ? p.bank.byWord.get(p.word.s)?.[0] : undefined
  return (
    <div className="mt-6 space-y-4 border-t border-line pt-6 text-center">
      <div className="flex items-center justify-center gap-3">
        <Hanzi text={text(p)} numeric={numeric(p)} className="text-5xl" />
        <AudioButton text={text(p)} />
      </div>
      <Pinyin marked={marked(p)} numeric={numeric(p)} className="block text-xl" />
      <p className="text-lg text-ink">{meaning(p)}</p>
      {p.word && <HskBadges lv={p.word.lv} />}
      {ex && (
        <div className="mx-auto max-w-xl pt-2 text-left">
          <SentenceView s={ex} highlight={p.word!.s} />
        </div>
      )}
    </div>
  )
}

function SelfGraded({ p, front, mistakeKind }: { p: P; front: React.ReactNode; mistakeKind: MistakeKind }) {
  const [shown, setShown] = useState(false)
  const elapsed = useTimer()
  const reveal = () => setShown(true)
  useSpaceToReveal(reveal, !shown)
  return (
    <div>
      <div className="text-center">{front}</div>
      {shown ? (
        <>
          <Answer {...p} />
          <div className="mt-8">
            <SelfGrade
              intervals={p.intervals}
              onGrade={(g) => p.onGrade({ grade: g, ms: elapsed(), ...(g === 1 ? { mistake: { kind: mistakeKind } } : {}) })}
            />
          </div>
        </>
      ) : (
        <div className="mt-10 flex justify-center">
          <Button variant="primary" size="lg" onClick={reveal}>
            Show answer <Kbd>Space</Kbd>
          </Button>
        </div>
      )}
    </div>
  )
}

function Recognition(p: P) {
  return (
    <SelfGraded
      p={p}
      mistakeKind="meaning"
      front={
        <>
          <p className="mb-3 text-sm text-ink-3">What does it mean? Say the pronunciation too.</p>
          <Hanzi text={text(p)} className="text-7xl" colored={false} />
        </>
      }
    />
  )
}

function Recall(p: P) {
  return (
    <SelfGraded
      p={p}
      mistakeKind="recall-failure"
      front={
        <>
          <p className="mb-3 text-sm text-ink-3">Recall the Chinese (write it in the air or on paper)</p>
          <p className="font-serif text-3xl text-ink">{meaning(p)}</p>
        </>
      }
    />
  )
}

function Listening(p: P) {
  const { speechRate } = useSettings()
  useEffect(() => {
    void audio.speak(text(p), { rate: speechRate }).catch(() => {})
  }, [p.word?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SelfGraded
      p={p}
      mistakeKind="listening"
      front={
        <>
          <p className="mb-3 text-sm text-ink-3">What did you hear? Recall the word and its meaning.</p>
          <div className="flex justify-center gap-2">
            <AudioButton text={text(p)} />
            <AudioButton text={text(p)} rate={0.55} label="slowly" />
          </div>
        </>
      }
    />
  )
}

function PinyinCard(p: P) {
  const target = p.word?.n
  const [verdict, setVerdict] = useState<PinyinVerdict | null>(null)
  const elapsed = useTimer()
  // Characters are practised for pinyin through their words.
  if (!target) return <Recognition {...p} />
  return (
    <div>
      <PinyinQuestion
        prompt={
          <div className="text-center">
            <p className="mb-3 text-sm text-ink-3">Type the pinyin with tones</p>
            <Hanzi text={text(p)} className="text-7xl" colored={false} />
          </div>
        }
        targetNumeric={target}
        onAnswer={(v) => {
          setVerdict(v)
          void audio.speak(text(p)).catch(() => {})
        }}
      />
      {verdict && (
        <>
          <Answer {...p} />
          <div className="mt-6 flex justify-center">
            <Button
              variant="primary"
              size="lg"
              autoFocus
              onClick={() =>
                p.onGrade(
                  verdict.correct
                    ? { grade: 3, ms: elapsed() }
                    : { grade: 1, ms: elapsed(), mistake: { kind: verdict.kind, detail: verdict.got } },
                )
              }
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function ToneCard(p: P) {
  const n = p.word?.n ?? ''
  const bases = basesOf(n)
  const tones = tonesOf(n)
  const [picked, setPicked] = useState<(Tone | null)[]>(() => bases.map(() => null))
  const [checked, setChecked] = useState(false)
  const elapsed = useTimer()
  const ok = checked && picked.every((t, i) => t === tones[i])
  const syl = useMemo(() => [...(p.word?.s ?? '')], [p.word?.s])
  if (!p.word || bases.length !== syl.length) return <Recognition {...p} />
  return (
    <div className="text-center">
      <p className="mb-3 text-sm text-ink-3">Choose the tone of each syllable (citation tones, before sandhi)</p>
      <div className="flex items-center justify-center gap-2">
        <Hanzi text={p.word.s} className="text-6xl" colored={false} />
        <AudioButton text={p.word.s} />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-6">
        {bases.map((b, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <span className="hanzi text-2xl text-ink">{syl[i]}</span>
            <span className="pinyin text-ink-2">{picked[i] ? markSyllable(b, picked[i]) : b}</span>
            <div className="flex gap-1">
              {([1, 2, 3, 4, 5] as Tone[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={checked}
                  onClick={() => setPicked((x) => x.map((v, k) => (k === i ? t : v)))}
                  className={cx(
                    'h-9 w-9 rounded-xs border text-sm',
                    picked[i] === t ? 'border-ink bg-ink text-bg' : 'border-line hover:border-ink-3',
                    checked && tones[i] === t && 'border-jade bg-jade/15 text-ink',
                  )}
                  aria-label={`syllable ${i + 1}, tone ${t === 5 ? 'neutral' : t}`}
                >
                  {t === 5 ? '·' : t}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!checked ? (
        <Button className="mt-8" variant="primary" size="lg" disabled={picked.some((x) => x === null)} onClick={() => setChecked(true)}>
          Check
        </Button>
      ) : (
        <div className="mt-6">
          <p className={cx('text-sm', ok ? 'text-jade' : 'text-cinnabar')} role="status">
            {ok ? 'All tones correct.' : `Answer: ${p.word.p}`}
          </p>
          <Button
            className="mt-4"
            variant="primary"
            autoFocus
            onClick={() => p.onGrade(ok ? { grade: 3, ms: elapsed() } : { grade: 1, ms: elapsed(), mistake: { kind: 'tone', detail: picked.join('') } })}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}

function WritingCard(p: P) {
  const c = p.char ?? p.dict.chars.get([...text(p)][0]!)!
  const ref = useRef<WriterHandle>(null)
  const [res, setRes] = useState<ReturnType<typeof gradeFromQuiz> | null>(null)
  const [summary, setSummary] = useState<{ strokes: number; mistakes: number; hinted: number; ms: number } | null>(null)
  const words = p.dict.wordsByChar.get(c.c)?.filter((w) => w.s !== c.c).slice(0, 2) ?? []
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div>
        <p className="text-sm text-ink-3">Write from memory</p>
        <p className="pinyin text-2xl text-ink">{c.p.join(', ')}</p>
        <p className="text-ink-2">{c.d ?? p.dict.bySimp.get(c.c)?.[0]?.m[0] ?? ''}</p>
        {words.length > 0 && <p className="mt-1 text-xs text-ink-3">as in {words.map((w) => w.s.replace(c.c, '＿')).join(', ')}</p>}
      </div>
      <WriterBox
        ref={ref}
        char={c.c}
        mode="recall"
        size={280}
        onResult={(r) => {
          setRes(gradeFromQuiz(r))
          setSummary({ strokes: r.strokes, mistakes: r.totalMistakes, hinted: r.hinted, ms: r.ms })
        }}
      />
      {res === null ? (
        <Button size="sm" variant="quiet" onClick={() => ref.current?.revealStroke()}>
          Reveal next stroke
        </Button>
      ) : (
        <div>
          <p className="text-sm text-ink-2" role="status">
            {summary!.mistakes === 0 ? 'Perfect stroke order.' : `${summary!.mistakes} mismatched stroke attempt(s)`}
            {summary!.hinted ? ` · ${summary!.hinted} hinted` : ''} → graded <Tag>{['Again', 'Hard', 'Good', 'Easy'][res - 1]}</Tag>
          </p>
          <Button
            className="mt-3"
            variant="primary"
            autoFocus
            onClick={() =>
              p.onGrade({
                grade: res,
                ms: summary!.ms,
                writing: { strokes: summary!.strokes, mistakes: summary!.mistakes, hinted: summary!.hinted },
                ...(res === 1 ? { mistake: { kind: 'stroke-order' as const, detail: `${summary!.mistakes} mistakes, ${summary!.hinted} hinted` } } : {}),
              })
            }
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
