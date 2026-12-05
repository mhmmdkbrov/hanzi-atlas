/**
 * Chinese-specific display components: tone-coloured pinyin and hanzi, audio buttons.
 */
import { useEffect, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { Link } from 'react-router'
import { audio } from '@/audio/speech'
import { useSettings } from '@/db/settings'
import { tonesOf } from '@/domain/pinyin'
import { cx } from './ui'

const TONE_CLASS = ['', 'text-tone-1', 'text-tone-2', 'text-tone-3', 'text-tone-4', 'text-tone-5'] as const

/** Tone-marked pinyin, coloured by tone when enabled. `numeric` drives colours. */
export function Pinyin({ marked, numeric, className }: { marked: string; numeric?: string; className?: string }) {
  const { toneColors } = useSettings()
  const syl = marked.split(' ')
  const tones = numeric ? tonesOf(numeric) : []
  if (!toneColors || tones.length !== syl.length)
    return <span className={cx('pinyin', className)}>{marked}</span>
  return (
    <span className={cx('pinyin', className)}>
      {syl.map((s, i) => (
        <span key={i} className={TONE_CLASS[tones[i]!]}>
          {s}
          {i < syl.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  )
}

/** Hanzi with per-character tone colour (when the syllable count matches). */
export function Hanzi({
  text,
  numeric,
  className,
  colored = true,
}: {
  text: string
  numeric?: string
  className?: string
  colored?: boolean
}) {
  const { toneColors } = useSettings()
  const chars = [...text]
  const tones = numeric ? tonesOf(numeric) : []
  if (!colored || !toneColors || tones.length !== chars.length)
    return (
      <span lang="zh-CN" className={cx('hanzi', className)}>
        {text}
      </span>
    )
  return (
    <span lang="zh-CN" className={cx('hanzi', className)}>
      {chars.map((c, i) => (
        <span key={i} className={TONE_CLASS[tones[i]!]}>
          {c}
        </span>
      ))}
    </span>
  )
}

let audioAvailable: Promise<boolean> | null = null
export function useAudioAvailable() {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => {
    audioAvailable ??= audio.available()
    let live = true
    void audioAvailable.then((v) => live && setOk(v))
    return () => {
      live = false
    }
  }, [])
  return ok
}

export function AudioButton({ text, label, size = 'md', rate }: { text: string; label?: string; size?: 'sm' | 'md'; rate?: number }) {
  const ok = useAudioAvailable()
  const { speechRate } = useSettings()
  const [busy, setBusy] = useState(false)
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'
  if (ok === false)
    return (
      <span
        className={cx('inline-flex items-center justify-center rounded-xs text-ink-3', dim)}
        title="No Mandarin voice is installed in this browser. See Settings → Audio."
      >
        <VolumeX size={size === 'sm' ? 14 : 18} aria-hidden />
        <span className="sr-only">Audio unavailable</span>
      </span>
    )
  return (
    <button
      type="button"
      onClick={async () => {
        setBusy(true)
        try {
          await audio.speak(text, { rate: rate ?? speechRate })
        } finally {
          setBusy(false)
        }
      }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-xs border border-line text-ink-2 hover:border-ink-3 hover:text-ink',
        dim,
        busy && 'text-accent',
      )}
      title={`Play ${label ?? text} — ${audio.label}`}
      aria-label={`Play ${label ?? text} (synthesized voice)`}
    >
      <Volume2 size={size === 'sm' ? 14 : 18} aria-hidden />
    </button>
  )
}

/** Clickable Chinese token linking to the vocabulary entry or character page. */
export function WordLink({ simp, children, className }: { simp: string; children?: React.ReactNode; className?: string }) {
  const to = [...simp].length === 1 ? `/characters/${encodeURIComponent(simp)}` : `/vocabulary/${encodeURIComponent(simp)}`
  return (
    <Link to={to} className={cx('hanzi rounded-xs hover:bg-accent/10 hover:text-accent', className)} lang="zh-CN">
      {children ?? simp}
    </Link>
  )
}

export function HskBadges({ lv }: { lv: Partial<Record<string, number>> }) {
  const short: Record<string, string> = { 'hsk2-legacy': '2.0', hsk2021: '2021', hsk2025: '2025' }
  const entries = Object.entries(lv).filter(([, v]) => v !== undefined)
  if (!entries.length) return null
  return (
    <span className="inline-flex flex-wrap gap-1">
      {entries.map(([k, v]) => (
        <span
          key={k}
          title={`${k}: level ${v}`}
          className="inline-flex items-center rounded-xs border border-line px-1.5 py-0.5 text-[10px] leading-none text-ink-3"
        >
          HSK{short[k]}·{v}
        </span>
      ))}
    </span>
  )
}
