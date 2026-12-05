import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useDictionary, useSentences } from '@/data/hooks'
import type { WordRecord } from '@/data/types'
import { charItem, ensureCards, gradeSkill, wordItem } from '@/db/learning'
import { db } from '@/db/db'
import { useSettings } from '@/db/settings'
import { lookalikeWords, rng, wordDistractors } from '@/domain/distractors'
import { AudioButton, Hanzi, HskBadges, Pinyin, useAudioAvailable } from '@/design/chinese'
import { Button, Card, Meter, Notice, Spinner, Tag } from '@/design/ui'
import { ChoiceQuestion, PinyinQuestion } from '@/features/exercises/exercises'
import { Breakdown, Etymology, MnemonicBuilder } from '@/features/characters/parts'
import { SentenceView } from '@/features/sentences/SentenceView'
import { WriterBox, gradeFromQuiz, type QuizResult, type WriterHandle } from '@/features/writing/WriterBox'
import { useLiveQuery } from 'dexie-react-hooks'
import { buildSteps, charSkills, type Step } from './lesson'
import { audio } from '@/audio/speech'
import type { Dictionary, SentenceBank } from '@/data/load'
import type { Settings } from '@/db/db'

const MODULE = 'learning-path'

export function LessonRunner({ words, pool, onDone }: { words: WordRecord[]; pool: WordRecord[]; onDone: () => void }) {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const audioOk = useAudioAvailable()
  const reviewedKeys = useLiveQuery(async () => {
    const ids = new Set<string>()
    for (const w of words) {
      ids.add(wordItem(w.id))
      for (const c of w.s) ids.add(charItem(c))
    }
    const rows = await db.cards.where('itemId').anyOf([...ids]).toArray()
    return new Set(rows.filter((r) => r.card.state !== 0).map((r) => r.id))
  }, [words])

  // Freeze the step list once computed so grading mid-lesson does not reshuffle it.
  const stepsRef = useRef<Step[] | null>(null)
  if (!stepsRef.current && reviewedKeys && audioOk !== null) {
    stepsRef.current = buildSteps(dict, words, {
      reviewed: reviewedKeys,
      skills: settings.skills,
      audio: audioOk,
      hasSentence: (s) => (bank.byWord.get(s)?.length ?? 0) > 0,
    })
  }
  const steps = stepsRef.current
  const [i, setI] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [results, setResults] = useState<{ right: number; wrong: number }>({ right: 0, wrong: 0 })

  if (!steps) return <Spinner label="Preparing lesson" />
  if (i >= steps.length)
    return (
      <Card className="p-8 text-center">
        <p className="seal mx-auto h-16 w-16 rounded-xs text-3xl">成</p>
        <h2 className="mt-4 font-serif text-2xl text-ink">Lesson complete</h2>
        <p className="mt-2 text-ink-2">
          {words.length} new word{words.length === 1 ? '' : 's'} · {results.right} checks right · {results.wrong} to revisit soon
        </p>
        <p className="mt-1 text-sm text-ink-3">Each skill now has its own review schedule. Missed checks come back within minutes.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="primary" onClick={onDone}>
            Back to the path
          </Button>
        </div>
      </Card>
    )

  const step = steps[i]!
  const next = () => {
    setAnswered(false)
    setI((x) => x + 1)
  }
  const score = (ok: boolean) => setResults((r) => (ok ? { ...r, right: r.right + 1 } : { ...r, wrong: r.wrong + 1 }))
  const needsAnswer = ['meaning-check', 'pinyin-check', 'listening-check', 'recall-check', 'trace', 'write-recall'].includes(step.type)

  return (
    <div>
      <div className="mb-6 flex items-center gap-4">
        <Meter value={i / steps.length} label="Lesson progress" />
        <span className="text-xs whitespace-nowrap text-ink-3 tabular-nums">
          {i + 1} / {steps.length}
        </span>
      </div>
      <Card className="min-h-[420px] p-6 sm:p-10">
        <StepView
          key={i}
          step={step}
          pool={pool}
          dict={dict}
          bank={bank}
          settings={settings}
          onAnswered={(ok) => {
            setAnswered(true)
            if (ok !== null) score(ok)
          }}
        />
      </Card>
      <div className="mt-4 flex justify-end">
        <Button variant="primary" size="lg" onClick={next} disabled={needsAnswer && !answered} autoFocus={!needsAnswer}>
          {i === steps.length - 1 ? 'Finish' : 'Continue'} <ArrowRight size={18} />
        </Button>
      </div>
    </div>
  )
}

interface StepProps {
  step: Step
  pool: WordRecord[]
  dict: Dictionary
  bank: SentenceBank
  settings: Settings
  onAnswered: (ok: boolean | null) => void
}

function StepView({ step, pool, dict, bank, settings, onAnswered }: StepProps) {
  const wordSkills = () => settings.skills.filter((s) => ['recognition', 'recall', 'pinyin', 'listening', 'tone'].includes(s))
  // distractors are computed once per step (stable across re-renders)
  const options = useMemo(() => {
    if (!('word' in step)) return []
    const src = pool.length > 20 ? pool : dict.words
    if (step.type === 'meaning-check') return wordDistractors(dict, step.word, src, 3)
    if (step.type === 'listening-check' || step.type === 'recall-check') return lookalikeWords(dict, step.word, src, 3)
    return []
  }, [step, pool, dict])
  const order = useMemo(() => Math.random(), [step])
  switch (step.type) {
    case 'char-intro': {
      const c = dict.chars.get(step.char)!
      return (
        <div className="grid gap-8 sm:grid-cols-[auto_1fr]">
          <div className="text-center">
            <div className="hanzi text-[7rem] leading-none text-ink">{c.c}</div>
            <div className="pinyin mt-2 text-lg text-ink-2">{c.p.join(', ')}</div>
          </div>
          <div className="space-y-5">
            <div>
              <Tag>new character</Tag>
              <p className="mt-2 text-lg text-ink">{c.d ?? 'Definition missing in source data.'}</p>
              <p className="text-sm text-ink-3">
                {c.sc ? `${c.sc} strokes` : ''}
                {c.r ? ` · radical ${c.r}` : ''}
              </p>
            </div>
            <Breakdown c={c} dict={dict} />
            <Etymology c={c} />
            <MnemonicBuilder c={c} dict={dict} />
          </div>
        </div>
      )
    }
    case 'stroke-demo':
      return <StrokeDemo char={step.char} />
    case 'trace':
      return (
        <WritingStep
          char={step.char}
          mode="trace"
          title="Trace it"
          hint="Follow the outline stroke by stroke. Hints appear after one miss."
          onDone={() => onAnswered(null)}
        />
      )
    case 'write-recall':
      return (
        <WritingStep
          char={step.char}
          mode="recall"
          title="Write it from memory"
          hint={`${step.word.m[0] ?? ''} — write ${[...step.word.s].length > 1 ? `the character ${step.word.s.indexOf(step.char) + 1} of ${step.word.s.length}` : 'the character'}. After 3 misses the stroke is hinted.`}
          prompt={<Pinyin marked={dict.chars.get(step.char)?.p[0] ?? ''} className="text-2xl text-ink" />}
          onDone={async (r) => {
            const grade = gradeFromQuiz(r)
            await ensureCards(charItem(step.char), charSkills(dict, step.char, settings.skills))
            await gradeSkill({
              itemId: charItem(step.char),
              skill: 'writing',
              grade,
              module: MODULE,
              ms: r.ms,
              ...(grade === 1 ? { mistake: { kind: 'stroke-order', detail: `${r.totalMistakes} stroke mistakes, ${r.hinted} hinted` } } : {}),
            })
            await db.writing.add({ char: step.char, at: Date.now(), mode: 'recall', strokes: r.strokes, mistakes: r.totalMistakes, hinted: r.hinted, ms: r.ms })
            onAnswered(grade >= 3)
          }}
        />
      )
    case 'word-intro':
      return <WordIntro w={step.word} dict={dict} />
    case 'meaning-check': {
      const w = step.word
      const opts = options
      return (
        <ChoiceQuestion
          prompt={
            <div className="text-center">
              <p className="mb-2 text-sm text-ink-3">What does this mean?</p>
              <Hanzi text={w.s} numeric={w.n} className="text-6xl" colored={false} />
            </div>
          }
          choices={shuffleChoices(order, [
            { key: w.id, label: w.m.slice(0, 2).join('; ') || '(definition missing)', correct: true },
            ...opts.map((o) => ({ key: o.id, label: o.m.slice(0, 2).join('; '), correct: false })),
          ])}
          onAnswer={async (ok, picked, ms) => {
            await ensureCards(wordItem(w.id), wordSkills())
            await gradeSkill({
              itemId: wordItem(w.id),
              skill: 'recognition',
              grade: ok ? 3 : 1,
              module: MODULE,
              ms,
              ...(ok ? {} : { mistake: { kind: 'meaning' as const, confusedWith: picked.key.split('|')[0]! } }),
            })
            onAnswered(ok)
          }}
        />
      )
    }
    case 'pinyin-check': {
      const w = step.word
      return (
        <PinyinQuestion
          prompt={
            <div className="text-center">
              <p className="mb-2 text-sm text-ink-3">Type the pinyin with tones</p>
              <Hanzi text={w.s} className="text-6xl" colored={false} />
              <p className="mt-2 text-sm text-ink-3">{w.m[0]}</p>
            </div>
          }
          targetNumeric={w.n}
          onAnswer={async (v, ms) => {
            await ensureCards(wordItem(w.id), wordSkills())
            const syllablesRight = v.correct || v.kind === 'tone'
            if (settings.skills.includes('pinyin'))
              await gradeSkill({
                itemId: wordItem(w.id),
                skill: 'pinyin',
                grade: v.correct ? 3 : 1,
                module: MODULE,
                ms,
                ...(v.correct ? {} : { mistake: { kind: v.kind, detail: v.got } }),
              })
            if (settings.skills.includes('tone') && syllablesRight)
              await gradeSkill({ itemId: wordItem(w.id), skill: 'tone', grade: v.correct ? 3 : 1, module: MODULE, ms })
            void audio.speak(w.s, { rate: settings.speechRate }).catch(() => {})
            onAnswered(v.correct)
          }}
        />
      )
    }
    case 'listening-check': {
      const w = step.word
      const opts = options
      return (
        <ChoiceQuestion
          prompt={
            <div className="text-center">
              <p className="mb-3 text-sm text-ink-3">Listen, then pick what you heard</p>
              <ListenPrompt text={w.s} />
            </div>
          }
          choices={shuffleChoices(order, [
            { key: w.id, label: <Hanzi text={w.s} className="text-2xl" colored={false} />, correct: true },
            ...opts.map((o) => ({ key: o.id, label: <Hanzi text={o.s} className="text-2xl" colored={false} />, correct: false })),
          ])}
          onAnswer={async (ok, picked, ms) => {
            await ensureCards(wordItem(w.id), wordSkills())
            await gradeSkill({
              itemId: wordItem(w.id),
              skill: 'listening',
              grade: ok ? 3 : 1,
              module: MODULE,
              ms,
              ...(ok ? {} : { mistake: { kind: 'listening' as const, confusedWith: picked.key.split('|')[0]! } }),
            })
            onAnswered(ok)
          }}
        />
      )
    }
    case 'recall-check': {
      const w = step.word
      const opts = options
      return (
        <ChoiceQuestion
          prompt={
            <div className="text-center">
              <p className="mb-2 text-sm text-ink-3">Which is the Chinese for…</p>
              <p className="font-serif text-2xl text-ink">{w.m.slice(0, 2).join('; ')}</p>
              <Pinyin marked={w.p} numeric={w.n} className="mt-1 block text-ink-3" />
            </div>
          }
          choices={shuffleChoices(order, [
            { key: w.id, label: <Hanzi text={w.s} className="text-3xl" colored={false} />, correct: true },
            ...opts.map((o) => ({ key: o.id, label: <Hanzi text={o.s} className="text-3xl" colored={false} />, correct: false })),
          ])}
          onAnswer={async (ok, picked, ms) => {
            await ensureCards(wordItem(w.id), wordSkills())
            const confused = picked.key.split('|')[0]!
            const similar = !ok && [...confused].length === [...w.s].length && [...confused].filter((c, k) => c !== [...w.s][k]).length === 1
            await gradeSkill({
              itemId: wordItem(w.id),
              skill: 'recall',
              grade: ok ? 3 : 1,
              module: MODULE,
              ms,
              ...(ok ? {} : { mistake: { kind: similar ? ('similar-character' as const) : ('wrong-character' as const), confusedWith: confused } }),
            })
            onAnswered(ok)
          }}
        />
      )
    }
    case 'sentence': {
      const s = (bank.byWord.get(step.word.s) ?? [])[0]!
      return (
        <div>
          <p className="mb-4 text-sm text-ink-3">In context — tap any word to look it up</p>
          <SentenceView s={s} highlight={step.word.s} size="lg" />
        </div>
      )
    }
  }
}


function WordIntro({ w, dict }: { w: WordRecord; dict: Dictionary }) {
  return (
    <div className="grid gap-8 sm:grid-cols-[auto_1fr]">
      <div className="text-center">
        <Hanzi text={w.s} numeric={w.n} className="text-[6rem] leading-none" />
        <div className="mt-3 flex items-center justify-center gap-2">
          <Pinyin marked={w.p} numeric={w.n} className="text-xl" />
          <AudioButton text={w.s} />
        </div>
        {w.t !== w.s && <p className="hanzi mt-2 text-ink-3">Traditional: {w.t}</p>}
      </div>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="jade">new word</Tag>
          <HskBadges lv={w.lv} />
          {w.amb && <Tag tone="gold" title="A source listed this headword without saying which pronunciation">pronunciation ambiguous in source</Tag>}
        </div>
        {w.m.length ? (
          <ol className="list-inside list-decimal space-y-1 text-lg text-ink marker:text-ink-3">
            {w.m.slice(0, 5).map((m, k) => (
              <li key={k}>{m}</li>
            ))}
          </ol>
        ) : (
          <Notice>Definition missing in the source data for this entry.</Notice>
        )}
        {[...w.s].length > 1 && (
          <ul className="flex flex-wrap gap-4 border-t border-line pt-4">
            {[...w.s].map((c, k) => {
              const cr = dict.chars.get(c)
              return (
                <li key={k} className="flex items-center gap-2">
                  <span className="hanzi text-3xl text-ink">{c}</span>
                  <span className="text-sm text-ink-3">
                    <span className="pinyin block">{cr?.p[0]}</span>
                    {cr?.d?.split(';')[0]}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function shuffleChoices<T>(seed: number, arr: T[]): T[] {
  const a = [...arr]
  const rand = rng(Math.floor(seed * 1e9))
  for (let k = a.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1))
    ;[a[k], a[j]] = [a[j]!, a[k]!]
  }
  return a
}

function ListenPrompt({ text }: { text: string }) {
  const { speechRate } = useSettings()
  useEffect(() => {
    void audio.speak(text, { rate: speechRate }).catch(() => {})
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  return <AudioButton text={text} label="the word" />
}

function StrokeDemo({ char }: { char: string }) {
  const ref = useRef<WriterHandle>(null)
  const [speed, setSpeed] = useState(1)
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-sm text-ink-3">Watch the stroke order</p>
      <WriterBox ref={ref} char={char} mode="demo" autoplay speed={speed} size={260} />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => ref.current?.animate()}>
          Replay
        </Button>
        <Button size="sm" variant="quiet" onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}>
          {speed === 1 ? 'Slower' : 'Normal speed'}
        </Button>
      </div>
    </div>
  )
}

function WritingStep({
  char,
  mode,
  title,
  hint,
  prompt,
  onDone,
}: {
  char: string
  mode: 'trace' | 'recall'
  title: string
  hint: string
  prompt?: React.ReactNode
  onDone: (r: QuizResult) => void
}) {
  const ref = useRef<WriterHandle>(null)
  const [result, setResult] = useState<QuizResult | null>(null)
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div>
        <p className="font-serif text-xl text-ink">{title}</p>
        <p className="text-sm text-ink-3">{hint}</p>
        {prompt && <div className="mt-2">{prompt}</div>}
      </div>
      <WriterBox
        ref={ref}
        char={char}
        mode={mode}
        size={280}
        onResult={(r) => {
          setResult(r)
          onDone(r)
        }}
      />
      {result ? (
        <p className="text-sm text-ink-2" role="status">
          {result.totalMistakes === 0 ? 'Every stroke matched first time.' : `${result.totalMistakes} stroke attempt${result.totalMistakes === 1 ? '' : 's'} did not match`}
          {result.hinted ? ` · ${result.hinted} hinted` : ''}
          {result.backwards ? ` · ${result.backwards} drawn backwards` : ''}
        </p>
      ) : (
        <Button size="sm" variant="quiet" onClick={() => ref.current?.revealStroke()}>
          Reveal next stroke
        </Button>
      )}
    </div>
  )
}
