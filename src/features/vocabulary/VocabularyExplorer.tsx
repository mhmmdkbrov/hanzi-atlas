import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Link, useSearchParams } from 'react-router'
import { useCurricula, useDictionary } from '@/data/hooks'
import type { CurriculumId, WordRecord } from '@/data/types'
import { useSettings } from '@/db/settings'
import { searchWords, type MatchKind } from '@/domain/search'
import { hasHan } from '@/domain/pinyin'
import { Hanzi, HskBadges, Pinyin } from '@/design/chinese'
import { EmptyState, PageHeader, Segmented, Tag } from '@/design/ui'

const MATCH_LABEL: Record<MatchKind, string> = {
  'hanzi-exact': 'exact',
  hanzi: 'contains',
  'pinyin-exact': 'pinyin',
  pinyin: 'pinyin prefix',
  'english-exact': 'English',
  english: 'English',
}

export default function VocabularyExplorer() {
  const dict = useDictionary()
  const { curricula } = useCurricula()
  const settings = useSettings()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const dq = useDeferredValue(q)
  const [scope, setScope] = useState<'all' | CurriculumId>('all')
  const [level, setLevel] = useState<number | 'all'>('all')
  const [strokes, setStrokes] = useState('')

  const inScope = (w: WordRecord) => {
    if (scope === 'all') return true
    const l = w.lv[scope]
    return l !== undefined && (level === 'all' || l === level)
  }

  const results = useMemo(() => {
    const strokeN = Number(strokes)
    const strokeOk = (w: WordRecord) => !strokes || [...w.s].reduce((s, c) => s + (dict.chars.get(c)?.sc ?? 0), 0) === strokeN
    if (!dq.trim()) {
      const list = dict.words.filter((w) => inScope(w) && strokeOk(w))
      return list.map((w) => ({ word: w, kind: null as MatchKind | null }))
    }
    return searchWords(dict.words, dq, { limit: 500, filter: (w) => inScope(w) && strokeOk(w) }).map((h) => ({ word: h.word, kind: h.kind as MatchKind | null }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq, dict, scope, level, strokes])

  const parent = useRef<HTMLDivElement>(null)
  const virt = useVirtualizer({ count: results.length, getScrollElement: () => parent.current, estimateSize: () => 58, overscan: 12 })
  const cur = scope === 'all' ? null : curricula.find((c) => c.id === scope)

  return (
    <>
      <PageHeader
        title="Vocabulary Explorer"
        zh="词汇"
        lead={`${dict.words.length.toLocaleString()} word records from the supported HSK lists. Search by 汉字, pinyin (nǐhǎo, ni3hao3, nihao), or English.`}
      />
      <div className="sticky top-14 z-10 -mx-4 mb-4 bg-bg/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0 lg:top-0">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={q}
            autoFocus
            onChange={(e) => {
              setQ(e.target.value)
              setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
            }}
            placeholder="谢谢 · xie xie · xie4xie5 · thank"
            aria-label="Search vocabulary"
            className="h-12 min-w-0 flex-1 rounded-xs border border-line bg-surface px-4 text-lg outline-none focus:border-ink"
          />
          <input
            value={strokes}
            onChange={(e) => setStrokes(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            placeholder="strokes"
            aria-label="Total stroke count"
            className="h-12 w-24 rounded-xs border border-line bg-surface px-3 outline-none focus:border-ink"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Segmented
            label="Curriculum"
            value={scope}
            onChange={(v) => {
              setScope(v)
              setLevel('all')
            }}
            options={[{ value: 'all' as const, label: 'All' }, ...curricula.map((c) => ({ value: c.id, label: c.shortName }))]}
          />
          {cur && (
            <Segmented label="Level" value={level} onChange={setLevel} options={[{ value: 'all' as const, label: 'All' }, ...cur.levels.map((l) => ({ value: l.level, label: `L${l.level}` }))]} />
          )}
          <span className="text-sm text-ink-3" role="status">
            {results.length.toLocaleString()} result{results.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {results.length === 0 && hasHan(dq) && [...dq].some((c) => dict.chars.has(c)) ? (
        <EmptyState title={`“${dq.trim()}” is not an entry in the HSK word lists`}>
          <p>It may be a phrase or a word outside the supported lists. Its characters:</p>
          <p className="mt-3 flex flex-wrap justify-center gap-2">
            {[...new Set(dq)].filter((c) => dict.chars.has(c)).map((c) => (
              <Link key={c} to={`/characters/${encodeURIComponent(c)}`} className="rounded-xs border border-line bg-surface px-3 py-1 hover:border-ink">
                <span className="hanzi text-2xl text-ink">{c}</span> <span className="text-xs text-ink-3">{dict.chars.get(c)?.d?.split(/[;,]/)[0]}</span>
              </Link>
            ))}
          </p>
        </EmptyState>
      ) : results.length === 0 ? (
        <EmptyState title="No matches">
          Try fewer letters, leave out tones, or search English. Only words from the supported HSK lists are included; the full CC-CEDICT dictionary is an optional build step (see DATA_SOURCES.md).
        </EmptyState>
      ) : (
        <div ref={parent} className="h-[65vh] overflow-auto rounded-xs border border-line bg-surface" role="list" aria-label="Search results">
          <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
            {virt.getVirtualItems().map((v) => {
              const { word: w, kind } = results[v.index]!
              return (
                <div key={w.id} role="listitem" className="absolute inset-x-0 border-b border-line" style={{ transform: `translateY(${v.start}px)`, height: v.size }}>
                  <Link to={`/vocabulary/${encodeURIComponent(w.s)}`} className="flex h-full items-center gap-4 px-4 hover:bg-surface-2">
                    <Hanzi text={w.s} numeric={w.n} className="w-28 shrink-0 truncate text-2xl" />
                    <Pinyin marked={w.p} numeric={w.n} className="w-32 shrink-0 truncate text-sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink-2">{w.m.slice(0, 3).join('; ') || '—'}</span>
                    <span className="hidden shrink-0 sm:inline">
                      <HskBadges lv={w.lv} />
                    </span>
                    {kind && <Tag>{MATCH_LABEL[kind]}</Tag>}
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-3">
        Definitions: CC-CEDICT (CC BY-SA 4.0). Azerbaijani glosses are not included yet — no verified, openly licensed source was found. Current curriculum: {settings.curriculum}.
      </p>
    </>
  )
}
