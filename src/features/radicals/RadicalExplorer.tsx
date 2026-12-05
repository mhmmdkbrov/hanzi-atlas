import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useDictionary } from '@/data/hooks'
import { useSettings } from '@/db/settings'
import { filterChars } from '@/domain/search'
import { cx, PageHeader, SectionTitle, Toggle } from '@/design/ui'

export default function RadicalExplorer() {
  const dict = useDictionary()
  const settings = useSettings()
  const [params, setParams] = useSearchParams()
  const radical = params.get('r') ?? ''
  const [strokes, setStrokes] = useState<number | undefined>(undefined)
  const [mine, setMine] = useState(false)

  const radicals = useMemo(() => {
    const list = [...dict.charsByRadical.entries()].map(([r, cs]) => ({
      r,
      count: cs.length,
      sc: dict.chars.get(r)?.sc ?? 99,
      d: dict.chars.get(r)?.d,
    }))
    return list.sort((a, b) => a.sc - b.sc || b.count - a.count)
  }, [dict])

  const chars = useMemo(() => {
    const base = filterChars(dict.chars.values(), { inCurriculumOnly: true, ...(radical ? { radical } : {}), ...(strokes ? { strokes } : {}) })
    return mine ? base.filter((c) => settings.levels.includes(c.lv[settings.curriculum] ?? -1)) : base
  }, [dict, radical, strokes, mine, settings.levels, settings.curriculum])

  const strokeCounts = useMemo(() => {
    const s = new Set<number>()
    for (const c of dict.chars.values()) if (c.sc && Object.keys(c.lv).length) s.add(c.sc)
    return [...s].sort((a, b) => a - b)
  }, [dict])

  const rd = radical ? dict.chars.get(radical) : undefined

  return (
    <>
      <PageHeader title="Radical Explorer" zh="部首" lead="Browse curriculum characters by radical (as listed in Make Me a Hanzi) and by stroke count." />
      <section className="mb-8">
        <SectionTitle aside={radical && <button type="button" className="text-xs text-accent hover:underline" onClick={() => setParams({})}>Clear</button>}>
          Radicals ({radicals.length})
        </SectionTitle>
        <ul className="flex flex-wrap gap-1.5">
          {radicals.map((r) => (
            <li key={r.r}>
              <button
                type="button"
                onClick={() => setParams(r.r === radical ? {} : { r: r.r })}
                title={`${r.r}${r.d ? ` — ${r.d}` : ''} (${r.count} characters)`}
                aria-pressed={r.r === radical}
                className={cx('hanzi relative h-11 w-11 rounded-xs border text-xl', r.r === radical ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink-3')}
              >
                {r.r}
                <span className="absolute right-0.5 bottom-0 font-sans text-[9px] text-ink-3">{r.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="mb-6 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-ink-2">
          Strokes
          <select
            value={strokes ?? ''}
            onChange={(e) => setStrokes(e.target.value ? Number(e.target.value) : undefined)}
            className="h-9 rounded-xs border border-line bg-surface px-2"
          >
            <option value="">any</option>
            {strokeCounts.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="w-64">
          <Toggle checked={mine} onChange={setMine} label="Only my current levels" />
        </div>
      </section>
      <SectionTitle>
        {radical ? (
          <>
            Radical <span className="hanzi text-base normal-case">{radical}</span> {rd?.d ? `· ${rd.d}` : ''} — {chars.length} characters
          </>
        ) : (
          `${chars.length} characters`
        )}
      </SectionTitle>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
        {chars.slice(0, 600).map((c) => (
          <li key={c.c}>
            <Link
              to={`/characters/${encodeURIComponent(c.c)}`}
              className="flex aspect-square flex-col items-center justify-center rounded-xs border border-line bg-surface hover:border-ink"
              title={`${c.c} ${c.p.join(', ')} — ${c.d ?? ''}`}
            >
              <span className="hanzi text-3xl text-ink">{c.c}</span>
              <span className="text-[10px] text-ink-3">{c.sc} str.</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
