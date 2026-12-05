/**
 * Reusable exercise widgets. Each reports a result; callers decide how to grade.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { parsePinyin, numericToMarked, type Syllable } from '@/domain/pinyin'
import { SYLLABLE_SET } from '@/domain/search'
import { Button, cx, Kbd } from '@/design/ui'

export interface Choice {
  key: string
  label: ReactNode
  correct: boolean
}

export function ChoiceQuestion({
  prompt,
  choices,
  onAnswer,
  columns = 2,
}: {
  prompt: ReactNode
  choices: Choice[]
  onAnswer: (correct: boolean, picked: Choice, ms: number) => void
  columns?: 1 | 2
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const start = useRef(Date.now())
  const answered = picked !== null

  const choose = (c: Choice) => {
    if (answered) return
    setPicked(c.key)
    onAnswer(c.correct, c, Date.now() - start.current)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const n = Number(e.key)
      if (n >= 1 && n <= choices.length) choose(choices[n - 1]!)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div>
      <div className="mb-5">{prompt}</div>
      <div className={cx('grid gap-2', columns === 2 && 'sm:grid-cols-2')} role="group" aria-label="Answer choices">
        {choices.map((c, i) => {
          const isPicked = picked === c.key
          const state = !answered ? 'idle' : c.correct ? 'right' : isPicked ? 'wrong' : 'dim'
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => choose(c)}
              disabled={answered}
              className={cx(
                'flex min-h-14 items-center gap-3 rounded-xs border px-4 py-3 text-left transition-colors',
                state === 'idle' && 'border-line bg-surface hover:border-ink-3',
                state === 'right' && 'border-jade bg-jade/10',
                state === 'wrong' && 'border-cinnabar bg-cinnabar/10',
                state === 'dim' && 'border-line opacity-50',
              )}
            >
              <Kbd>{i + 1}</Kbd>
              <span className="min-w-0 flex-1">{c.label}</span>
              {state === 'right' && <Check size={18} className="text-jade" aria-label="correct" />}
              {state === 'wrong' && <X size={18} className="text-cinnabar" aria-label="incorrect" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export type PinyinVerdict = { correct: true } | { correct: false; kind: 'pinyin' | 'tone'; got: string }

/** Compare typed pinyin to a canonical numeric target. Neutral tone accepts no mark / 5 / 0. */
export function checkPinyin(input: string, targetNumeric: string): PinyinVerdict {
  const target = targetNumeric.split(' ')
  const parsed: Syllable[] | null = parsePinyin(input, SYLLABLE_SET, { neutralIfUnmarked: true })
  if (!parsed) return { correct: false, kind: 'pinyin', got: input }
  const got = parsed.map((s) => `${s.base}${s.tone ?? 5}`).join(' ')
  if (parsed.length !== target.length) return { correct: false, kind: 'pinyin', got }
  let toneOnly = true
  for (let i = 0; i < target.length; i++) {
    const t = target[i]!
    const p = parsed[i]!
    if (p.base !== t.slice(0, -1)) toneOnly = false
  }
  if (got === targetNumeric) return { correct: true }
  return { correct: false, kind: toneOnly ? 'tone' : 'pinyin', got }
}

export function PinyinQuestion({
  prompt,
  targetNumeric,
  onAnswer,
}: {
  prompt: ReactNode
  targetNumeric: string
  onAnswer: (v: PinyinVerdict, ms: number) => void
}) {
  const [value, setValue] = useState('')
  const [verdict, setVerdict] = useState<PinyinVerdict | null>(null)
  const start = useRef(Date.now())
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  const submit = () => {
    if (verdict || !value.trim()) return
    const v = checkPinyin(value, targetNumeric)
    setVerdict(v)
    onAnswer(v, Date.now() - start.current)
  }

  return (
    <div>
      <div className="mb-5">{prompt}</div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <label className="sr-only" htmlFor="pinyin-answer">
          Pinyin with tones
        </label>
        <input
          id="pinyin-answer"
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          readOnly={!!verdict}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="e.g. ni3 hao3 or nǐ hǎo"
          className={cx(
            'pinyin h-12 min-w-0 flex-1 rounded-xs border bg-surface px-4 text-lg text-ink outline-none focus:border-ink',
            verdict === null ? 'border-line' : verdict.correct ? 'border-jade' : 'border-cinnabar',
          )}
        />
        <Button type="submit" variant="primary" size="lg" disabled={!!verdict || !value.trim()}>
          Check
        </Button>
      </form>
      {value && !verdict && <p className="mt-2 text-sm text-ink-3">Preview: {previewMarks(value)}</p>}
      {verdict && (
        <p className={cx('mt-3 text-sm', verdict.correct ? 'text-jade' : 'text-cinnabar')} role="status">
          {verdict.correct
            ? 'Correct.'
            : verdict.kind === 'tone'
              ? `Right syllables, wrong tone: you wrote ${numericToMarked(verdict.got)}, answer is ${numericToMarked(targetNumeric)}.`
              : `Answer: ${numericToMarked(targetNumeric)}${verdict.got ? ` (you wrote ${verdict.got.includes(' ') || /\d/.test(verdict.got) ? numericToMarked(verdict.got) : verdict.got})` : ''}.`}
        </p>
      )}
      <p className="mt-2 text-xs text-ink-3">Type tones as numbers (ma3) or marks (mǎ). Neutral tone: no number, 5 or 0. ü: v or u:.</p>
    </div>
  )
}

function previewMarks(v: string) {
  const parsed = parsePinyin(v, SYLLABLE_SET, { neutralIfUnmarked: false })
  if (!parsed) return '—'
  return parsed.map((s) => (s.tone ? numericToMarked(`${s.base}${s.tone}`) : `${s.base}?`)).join(' ')
}

/** Self-graded flashcard: reveal, then Again/Hard/Good/Easy. */
export function SelfGrade({
  intervals,
  onGrade,
}: {
  intervals?: Partial<Record<1 | 2 | 3 | 4, string>>
  onGrade: (g: 1 | 2 | 3 | 4) => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) onGrade(n as 1 | 2 | 3 | 4)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onGrade])
  const labels = ['Again', 'Hard', 'Good', 'Easy'] as const
  const tones = ['border-cinnabar text-cinnabar', 'border-gold text-gold', 'border-jade text-jade', 'border-ink-3 text-ink']
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="How well did you remember?">
      {labels.map((l, i) => (
        <button
          key={l}
          type="button"
          onClick={() => onGrade((i + 1) as 1 | 2 | 3 | 4)}
          className={cx('flex flex-col items-center rounded-xs border bg-surface py-2.5 text-sm font-medium hover:bg-surface-2', tones[i])}
        >
          {l}
          <span className="text-[11px] font-normal text-ink-3">
            {intervals?.[(i + 1) as 1 | 2 | 3 | 4] ?? ''} <Kbd>{i + 1}</Kbd>
          </span>
        </button>
      ))}
    </div>
  )
}
