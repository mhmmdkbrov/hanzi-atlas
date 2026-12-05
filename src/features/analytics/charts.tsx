/**
 * Minimal, dependency-free charts. Single-series magnitude → one hue (accent),
 * recessive baseline, rounded data-ends anchored to the baseline, 2px gaps,
 * hover tooltip, and an accessible table alternative.
 */
import { useId, useState } from 'react'

export function BarSpark({
  values,
  labels,
  label,
  height = 64,
  unit = 'reviews',
}: {
  values: readonly number[]
  labels?: readonly string[]
  label: string
  height?: number
  unit?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const id = useId()
  const max = Math.max(1, ...values)
  const n = values.length
  const W = 100 / n
  const names = labels ?? values.map((_, i) => (i === 0 ? 'today' : `+${i}d`))
  return (
    <figure className="relative" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        {label}
      </figcaption>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden onMouseLeave={() => setHover(null)}>
        <line x1="0" x2="100" y1={height - 0.5} y2={height - 0.5} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {values.map((v, i) => {
          const h = v === 0 ? 0 : Math.max(2, (v / max) * (height - 6))
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              {/* hit target larger than the mark */}
              <rect x={i * W} y={0} width={W} height={height} fill="transparent" />
              {h > 0 && (
                <rect
                  x={i * W + W * 0.18}
                  y={height - 1 - h}
                  width={W * 0.64}
                  height={h}
                  rx={1.2}
                  fill={hover === i ? 'var(--ink)' : i === 0 ? 'var(--accent)' : 'var(--ink-3)'}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -top-8 rounded-xs border border-line bg-surface px-2 py-1 text-xs whitespace-nowrap text-ink shadow-[var(--shadow)]"
          style={{ left: `${Math.min(88, Math.max(0, (hover + 0.5) * W - 6))}%` }}
        >
          <span className="text-ink-3">{names[hover]}</span> · <span className="tabular-nums">{values[hover]}</span> {unit}
        </div>
      )}
      <div className="mt-1 flex justify-between text-[10px] text-ink-3">
        <span>{names[0]}</span>
        <span>{names[n - 1]}</span>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {values.map((v, i) => (
            <tr key={i}>
              <th scope="row">{names[i]}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
