import { useCurricula } from '@/data/hooks'
import type { CurriculumId, CurriculumMeta } from '@/data/types'
import { updateSettings, useSettings } from '@/db/settings'
import { cx, Tag } from '@/design/ui'

export function statusTag(c: CurriculumMeta) {
  const tone = c.status === 'verified' ? 'jade' : c.status === 'near-complete' ? 'gold' : 'cinnabar'
  return (
    <Tag tone={tone} title={c.statusNote}>
      {c.status === 'verified' ? 'verified list' : c.status === 'near-complete' ? 'near-complete list' : 'unverified list'}
    </Tag>
  )
}

/** Choose curriculum generation and the levels being studied. Progress is shared across all. */
export function CurriculumPicker({ compact = false }: { compact?: boolean }) {
  const { curricula } = useCurricula()
  const settings = useSettings()

  const choose = (id: CurriculumId) => {
    if (id === settings.curriculum) return
    void updateSettings({ curriculum: id, levels: [1] })
  }
  const toggleLevel = (level: number) => {
    const has = settings.levels.includes(level)
    const next = has ? settings.levels.filter((l) => l !== level) : [...settings.levels, level].sort()
    if (next.length) void updateSettings({ levels: next })
  }

  return (
    <div className="grid gap-3">
      {curricula.map((c) => {
        const active = c.id === settings.curriculum
        return (
          <div
            key={c.id}
            className={cx('rounded-xs border bg-surface p-4 transition-colors', active ? 'border-ink' : 'border-line hover:border-ink-3')}
          >
            <button type="button" onClick={() => choose(c.id)} className="block w-full text-left" aria-pressed={active}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cx('h-3 w-3 rounded-full border', active ? 'border-accent bg-accent' : 'border-ink-3')} aria-hidden />
                <span className="font-medium text-ink">{c.name}</span>
                {statusTag(c)}
                <Tag>{c.kind === 'standard' ? 'proficiency standard' : 'exam syllabus'}</Tag>
              </div>
              {!compact && (
                <p className="mt-1 pl-5 text-xs text-ink-3">
                  {c.publisher} · {c.published} · {c.statusNote}
                </p>
              )}
            </button>
            {active && (
              <div className="mt-3 flex flex-wrap gap-2 pl-5" role="group" aria-label="Levels to study">
                {c.levels.map((l) => {
                  const on = settings.levels.includes(l.level)
                  return (
                    <button
                      key={l.level}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleLevel(l.level)}
                      className={cx(
                        'rounded-xs border px-3 py-1.5 text-left text-sm transition-colors',
                        on ? 'border-accent bg-accent/8 text-ink' : 'border-line text-ink-2 hover:border-ink-3',
                      )}
                    >
                      <span className="font-medium">Level {l.level}</span>
                      <span
                        className="block text-[11px] text-ink-3"
                        title={`${l.entries} list entries (official: ${l.officialCumulative}); ${l.cumulative} distinct word records after merging repeated senses`}
                      >
                        {l.entries} entries · {l.charCount} chars
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
      <p className="text-xs text-ink-3">
        Your progress belongs to words and characters, not to a curriculum: switching keeps everything you have learned.
      </p>
    </div>
  )
}
