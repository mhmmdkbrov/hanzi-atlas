/**
 * Design-system primitives. All colours come from semantic tokens (index.css).
 */
import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

type Variant = 'primary' | 'quiet' | 'outline' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-110 border border-transparent',
  quiet: 'text-ink-2 hover:text-ink hover:bg-surface-2 border border-transparent',
  outline: 'border border-line text-ink hover:border-ink-3 bg-surface',
  danger: 'border border-cinnabar text-cinnabar hover:bg-cinnabar hover:text-accent-ink',
}
const SIZES = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: keyof typeof SIZES
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'outline', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    />
  )
})

export function ButtonLink({
  to,
  variant = 'outline',
  size = 'md',
  className,
  children,
}: {
  to: string
  variant?: Variant
  size?: keyof typeof SIZES
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xs font-medium transition-colors',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {children}
    </Link>
  )
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-xs border border-line bg-surface', className)} {...rest} />
}

export function PageHeader({
  title,
  zh,
  lead,
  actions,
}: {
  title: string
  zh?: string
  lead?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <h1 className="flex items-baseline gap-3 font-serif text-3xl font-semibold tracking-tight text-ink">
          {title}
          {zh && <span className="hanzi text-xl font-normal text-ink-3">{zh}</span>}
        </h1>
        {lead && <p className="mt-2 max-w-2xl text-ink-2">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">{children}</h2>
      {aside}
    </div>
  )
}

export function Tag({ children, tone = 'neutral', title }: { children: ReactNode; tone?: 'neutral' | 'jade' | 'cinnabar' | 'gold'; title?: string }) {
  const tones = {
    neutral: 'border-line text-ink-2',
    jade: 'border-jade/50 text-jade',
    cinnabar: 'border-cinnabar/50 text-cinnabar',
    gold: 'border-gold/50 text-gold',
  }
  return (
    <span title={title} className={cx('inline-flex items-center rounded-xs border px-1.5 py-0.5 text-[11px] leading-none font-medium whitespace-nowrap', tones[tone])}>
      {children}
    </span>
  )
}

/** Red seal-stamp label: used for statuses that need cultural emphasis. */
export function Seal({ children, size = 36, title }: { children: ReactNode; size?: number; title?: string }) {
  return (
    <span className="seal rounded-xs" style={{ width: size, height: size, fontSize: size * 0.42 }} title={title} aria-label={title}>
      {children}
    </span>
  )
}

export function Meter({ value, label, tone = 'accent' }: { value: number; label?: string; tone?: 'accent' | 'jade' | 'gold' | 'cinnabar' }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  const bg = { accent: 'bg-accent', jade: 'bg-jade', gold: 'bg-gold', cinnabar: 'bg-cinnabar' }[tone]
  return (
    <div role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
      <div className={cx('h-full rounded-full transition-[width] duration-500', bg)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="text-xs tracking-wide text-ink-3 uppercase">{label}</div>
      <div className="mt-1 font-serif text-3xl leading-none font-semibold text-ink tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-3">{hint}</div>}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xs border border-dashed border-line px-6 py-10 text-center">
      <p className="font-serif text-lg text-ink">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  )
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: readonly { value: T; label: ReactNode }[]
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full flex-wrap rounded-xs border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 rounded-xs px-3 text-sm transition-colors',
            o.value === value ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2">
      <span>
        <span className="block text-sm text-ink">{label}</span>
        {hint && <span className="block text-xs text-ink-3">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')}
      >
        <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-surface shadow transition-[left]', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
    </label>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-xs border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] text-ink-2">{children}</kbd>
}

export function Notice({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warn' }) {
  return (
    <div className={cx('rounded-xs border-l-2 px-4 py-3 text-sm', tone === 'warn' ? 'border-gold bg-gold/8 text-ink-2' : 'border-line bg-surface-2/60 text-ink-2')}>
      {children}
    </div>
  )
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-16 text-ink-3" aria-live="polite">
      <span className="hanzi animate-pulse text-3xl">墨</span>
      <span className="text-sm">{label}…</span>
    </div>
  )
}
