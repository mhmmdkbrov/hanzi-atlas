import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { useCurricula, useDictionary } from '@/data/hooks'
import { db } from '@/db/db'
import { useSettings } from '@/db/settings'
import { allCardsWithR } from '@/db/progress'
import { hasHan, stripTones } from '@/domain/pinyin'
import { BAND_LABEL, BAND_RANK, type Band } from '@/domain/mastery'
import { cx, PageHeader, Segmented, Spinner } from '@/design/ui'

const BAND_STYLE: Record<Band, string> = {
  new: 'border-line text-ink',
  learning: 'border-gold/60 text-ink',
  fragile: 'border-cinnabar/60 text-ink',
  solid: 'border-jade/60 text-ink',
  mastered: 'border-jade bg-jade/10 text-ink',
}

export default function CharacterIndex() {
  const dict = useDictionary()
  const { curricula } = useCurricula()
  const settings = useSettings()
  const navigate = useNavigate()
  const cur = curricula.find((c) => c.id === settings.curriculum)!
  const [level, setLevel] = useState<number | 'all'>('all')
  const [q, setQ] = useState('')
  const [skill, setSkill] = useState<'writing' | 'any'>('any')

  const bands = useLiveQuery(async () => {
    const cards = await allCardsWithR()
    const m = new Map<string, Band>()
    for (const c of cards) {
      if (skill === 'writing' && c.skill !== 'writing') continue
      const key = c.kind === 'char' ? c.itemId.slice(5) : null
      if (!key) continue
      const prev = m.get(key)
      // weakest skill determines the colour
      if (!prev || BAND_RANK[c.band] < BAND_RANK[prev]) m.set(key, c.band)
    }
    void db
    return m
  }, [skill])

  const chars = useMemo(() => {
    const list = [...dict.chars.values()].filter((c) => {
      const l = c.lv[settings.curriculum]
      return l !== undefined && (level === 'all' || l === level)
    })
    const query = q.trim()
    const filtered = !query
      ? list
      : hasHan(query)
        ? list.filter((c) => query.includes(c.c))
        : list.filter((c) => c.p.some((p) => stripTones(p).startsWith(stripTones(query).replace(/\d/g, ''))) || (c.d ?? '').toLowerCase().includes(query.toLowerCase()))
    return filtered.sort((a, b) => (a.lv[settings.curriculum] ?? 9) - (b.lv[settings.curriculum] ?? 9) || (a.sc ?? 99) - (b.sc ?? 99))
  }, [dict, settings.curriculum, level, q])

  if (!bands) return <Spinner />
  const counts = { started: 0 }
  for (const c of chars) if (bands.get(c.c) && bands.get(c.c) !== 'new') counts.started++

  return (
    <>
      <PageHeader
        title="Character Lab"
        zh="汉字"
        lead={`${chars.length} characters in ${cur.shortName}${level === 'all' ? '' : ` level ${level}`} · ${counts.started} started. Colour shows the weakest skill of each character.`}
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hasHan(q) && [...q.trim()].length === 1) navigate(`/characters/${encodeURIComponent(q.trim())}`)
          }}
          placeholder="Filter: 好, hao, good…"
          aria-label="Filter characters"
          className="h-10 w-64 rounded-xs border border-line bg-surface px-3 text-sm outline-none focus:border-ink"
        />
        <Segmented
          label="Level"
          value={level}
          onChange={setLevel}
          options={[{ value: 'all' as const, label: 'All' }, ...cur.levels.map((l) => ({ value: l.level, label: `L${l.level}` }))]}
        />
        <Segmented
          label="Colour by"
          value={skill}
          onChange={setSkill}
          options={[
            { value: 'any', label: 'weakest skill' },
            { value: 'writing', label: 'handwriting' },
          ]}
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-ink-3" aria-hidden>
        {(Object.keys(BAND_LABEL) as Band[]).map((b) => (
          <span key={b} className="inline-flex items-center gap-1.5">
            <span className={cx('h-3 w-3 rounded-xs border', BAND_STYLE[b])} /> {BAND_LABEL[b]}
          </span>
        ))}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
        {chars.map((c) => {
          const band = bands.get(c.c) ?? 'new'
          return (
            <li key={c.c}>
              <Link
                to={`/characters/${encodeURIComponent(c.c)}`}
                className={cx('flex aspect-square flex-col items-center justify-center rounded-xs border bg-surface transition-colors hover:border-ink', BAND_STYLE[band])}
                title={`${c.c} ${c.p.join(', ')} — ${c.d ?? ''} (${BAND_LABEL[band]})`}
              >
                <span className="hanzi text-3xl">{c.c}</span>
                <span className="pinyin text-[10px] text-ink-3">{c.p[0]}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
