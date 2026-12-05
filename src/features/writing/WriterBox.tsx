/**
 * Hanzi Writer wrapper (MIT library; Arphic-licensed stroke data served from /data/strokes).
 *
 * What is *measured*: Hanzi Writer's quiz matches each drawn stroke against the
 * expected stroke in order (shape, position, and direction unless backwards strokes
 * are accepted). Mistakes, hints and backwards strokes reported here come from that
 * matching. Nothing here scores handwriting beauty.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import HanziWriter from 'hanzi-writer'
import { strokeDataUrl } from '@/data/load'
import { useSettings } from '@/db/settings'
import { cx } from '@/design/ui'

export type WriterMode = 'demo' | 'trace' | 'guided' | 'recall'

export interface QuizResult {
  char: string
  strokes: number
  totalMistakes: number
  /** strokes where the correct stroke had to be highlighted */
  hinted: number
  /** strokes drawn in the wrong direction at least once */
  backwards: number
  /** strokes the learner chose to reveal */
  revealed: number
  ms: number
  /** per-stroke mistake counts */
  perStroke: number[]
}

export interface WriterHandle {
  animate(): void
  loop(): void
  stop(): void
  restart(): void
  revealStroke(): void
  showCharacter(): void
}

const charDataCache = new Map<string, Promise<unknown>>()
function loadCharData(char: string, onLoad: (d: never) => void, onError: (e?: unknown) => void) {
  let p = charDataCache.get(char)
  if (!p) {
    p = fetch(strokeDataUrl(char)).then((r) => {
      if (!r.ok) throw new Error(`No stroke data for ${char}`)
      return r.json()
    })
    p.catch(() => charDataCache.delete(char))
    charDataCache.set(char, p)
  }
  p.then((d) => onLoad(d as never), onError)
}

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

const HINT_AFTER: Record<WriterMode, number | false> = { demo: false, trace: 1, guided: 2, recall: 3 }

export const WriterBox = forwardRef<
  WriterHandle,
  {
    char: string
    mode: WriterMode
    size?: number
    speed?: number
    grid?: 'tian' | 'mi' | 'none'
    acceptBackwards?: boolean
    onResult?: (r: QuizResult) => void
    onStroke?: (strokeNum: number, ok: boolean) => void
    autoplay?: boolean
    className?: string
  }
>(function WriterBox({ char, mode, size = 280, speed = 1, grid, acceptBackwards = false, onResult, onStroke, autoplay = false, className }, ref) {
  const settings = useSettings()
  const host = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)
  const stats = useRef({ start: 0, perStroke: [] as number[], hinted: 0, backwards: new Set<number>(), revealed: 0 })
  const cb = useRef({ onResult, onStroke })
  cb.current = { onResult, onStroke }
  const g = grid ?? settings.grid

  useEffect(() => {
    const el = host.current
    if (!el) return
    el.innerHTML = ''
    setError(null)
    const ink = cssVar('--ink')
    const w = HanziWriter.create(el, char, {
      width: size,
      height: size,
      padding: 12,
      showOutline: mode === 'demo' || mode === 'trace' || mode === 'guided',
      showCharacter: mode === 'demo' && !autoplay ? true : false,
      strokeAnimationSpeed: speed,
      delayBetweenStrokes: Math.round(400 / speed),
      strokeColor: ink,
      radicalColor: cssVar('--cinnabar'),
      outlineColor: mode === 'guided' ? cssVar('--surface-2') : cssVar('--line'),
      highlightColor: cssVar('--gold'),
      drawingColor: ink,
      drawingWidth: Math.max(4, Math.round(size / 40)),
      charDataLoader: loadCharData,
      onLoadCharDataError: () => setError(`Stroke data for ${char} is not available offline yet, or does not exist.`),
    })
    writer.current = w

    if (mode === 'demo') {
      if (autoplay) void w.animateCharacter()
    } else {
      stats.current = { start: Date.now(), perStroke: [], hinted: 0, backwards: new Set(), revealed: 0 }
      const hintAfter = HINT_AFTER[mode]
      void w.quiz({
        leniency: mode === 'recall' ? 1 : 1.1,
        showHintAfterMisses: hintAfter,
        acceptBackwardsStrokes: acceptBackwards,
        highlightOnComplete: true,
        onMistake: (d) => {
          stats.current.perStroke[d.strokeNum] = d.mistakesOnStroke
          if (d.isBackwards) stats.current.backwards.add(d.strokeNum)
          cb.current.onStroke?.(d.strokeNum, false)
        },
        onCorrectStroke: (d) => {
          stats.current.perStroke[d.strokeNum] = d.mistakesOnStroke
          if (hintAfter !== false && d.mistakesOnStroke >= hintAfter) stats.current.hinted++
          cb.current.onStroke?.(d.strokeNum, true)
        },
        onComplete: (summary) => {
          const s = stats.current
          const strokes = Math.max(s.perStroke.length, 1)
          const perStroke = Array.from({ length: strokes }, (_, i) => s.perStroke[i] ?? 0)
          cb.current.onResult?.({
            char,
            strokes,
            totalMistakes: summary.totalMistakes,
            hinted: s.hinted,
            backwards: s.backwards.size,
            revealed: s.revealed,
            ms: Date.now() - s.start,
            perStroke,
          })
        },
      })
    }
    return () => {
      w.cancelQuiz()
      void w.pauseAnimation()
      writer.current = null
      el.innerHTML = ''
    }
    // re-create on theme change too (colours are read once)
  }, [char, mode, size, speed, acceptBackwards, autoplay, settings.theme, nonce])

  useImperativeHandle(
    ref,
    () => ({
      animate: () => {
        const w = writer.current
        if (!w) return
        void w.hideCharacter()
        void w.animateCharacter()
      },
      loop: () => void writer.current?.loopCharacterAnimation(),
      stop: () => void writer.current?.pauseAnimation(),
      restart: () => setNonce((n) => n + 1),
      revealStroke: () => {
        stats.current.revealed++
        stats.current.hinted++
        writer.current?.skipQuizStroke()
      },
      showCharacter: () => void writer.current?.showCharacter(),
    }),
    [],
  )

  return (
    <div className={cx('relative inline-block select-none', className)} style={{ width: size, height: size }}>
      <GridLines kind={g} size={size} />
      <div
        ref={host}
        className="relative touch-none"
        style={{ width: size, height: size }}
        aria-label={mode === 'demo' ? `Stroke order of ${char}` : `Writing area for ${char}. Draw each stroke in order with a mouse, finger or stylus.`}
        role="img"
      />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-ink-3" role="alert">
          {error}
        </div>
      )}
    </div>
  )
})

function GridLines({ kind, size }: { kind: 'tian' | 'mi' | 'none'; size: number }) {
  const s = size
  return (
    <svg className="pointer-events-none absolute inset-0" width={s} height={s} aria-hidden>
      <rect x="0.5" y="0.5" width={s - 1} height={s - 1} fill="var(--surface)" stroke="var(--grid-line)" strokeWidth="1.5" />
      {kind !== 'none' && (
        <g stroke="var(--grid-line)" strokeWidth="1" strokeDasharray="5 5">
          <line x1={s / 2} y1="0" x2={s / 2} y2={s} />
          <line x1="0" y1={s / 2} x2={s} y2={s / 2} />
          {kind === 'mi' && (
            <>
              <line x1="0" y1="0" x2={s} y2={s} />
              <line x1={s} y1="0" x2="0" y2={s} />
            </>
          )}
        </g>
      )}
    </svg>
  )
}

/**
 * Convert a quiz result into an FSRS grade for the handwriting skill.
 * Rules (documented in the Writing Studio):
 *  - any revealed stroke or ≥ 2 hinted strokes → Again
 *  - 1 hinted stroke, or mistakes > 25% of strokes → Hard
 *  - 0 mistakes and fast (< 2.5 s per stroke) → Easy
 *  - otherwise → Good
 */
export function gradeFromQuiz(r: QuizResult): 1 | 2 | 3 | 4 {
  if (r.revealed > 0 || r.hinted >= 2) return 1
  if (r.hinted === 1 || r.totalMistakes > Math.max(1, r.strokes * 0.25)) return 2
  if (r.totalMistakes === 0 && r.ms / r.strokes < 2500) return 4
  return 3
}
