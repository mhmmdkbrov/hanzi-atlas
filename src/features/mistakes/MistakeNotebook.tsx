import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { useDictionary } from '@/data/hooks'
import { db, type MistakeKind, type MistakeRow } from '@/db/db'
import { parseItem } from '@/db/learning'
import { Button, EmptyState, PageHeader, SectionTitle, Segmented, Spinner, Tag } from '@/design/ui'
import { startPractice } from '@/features/review/ReviewSession'

export const MISTAKE_LABEL: Record<MistakeKind, string> = {
  meaning: 'Wrong meaning',
  pinyin: 'Wrong pinyin',
  tone: 'Wrong tone',
  'stroke-order': 'Stroke order',
  'wrong-character': 'Wrong character',
  'similar-character': 'Look-alike confusion',
  grammar: 'Grammar / word order',
  listening: 'Listening',
  'recall-failure': 'Could not recall',
}

export default function MistakeNotebook() {
  const dict = useDictionary()
  const navigate = useNavigate()
  const [kind, setKind] = useState<MistakeKind | 'all'>('all')
  const [show, setShow] = useState<'open' | 'all'>('open')
  const rows = useLiveQuery(() => db.mistakes.orderBy('at').reverse().toArray(), [])

  const view = useMemo(() => {
    if (!rows) return null
    const filtered = rows.filter((m) => (show === 'all' || !m.resolved) && (kind === 'all' || m.kind === kind))
    const byKind = new Map<MistakeKind, number>()
    for (const m of rows) if (show === 'all' || !m.resolved) byKind.set(m.kind, (byKind.get(m.kind) ?? 0) + 1)
    // group per item+skill
    const groups = new Map<string, { itemId: string; skill: MistakeRow['skill']; list: MistakeRow[] }>()
    for (const m of filtered) {
      const k = `${m.itemId}::${m.skill}`
      const g = groups.get(k) ?? { itemId: m.itemId, skill: m.skill, list: [] }
      g.list.push(m)
      groups.set(k, g)
    }
    const sorted = [...groups.values()].sort((a, b) => b.list.length - a.list.length || b.list[0]!.at - a.list[0]!.at)
    return { filtered, byKind, groups: sorted }
  }, [rows, kind, show])

  if (!rows || !view) return <Spinner />

  const label = (itemId: string) => {
    const { kind: k, key } = parseItem(itemId)
    return k === 'word' ? (dict.byId.get(key)?.s ?? key) : key
  }
  const link = (itemId: string) => {
    const { kind: k, key } = parseItem(itemId)
    return k === 'char' ? `/characters/${encodeURIComponent(key)}` : `/vocabulary/${encodeURIComponent(dict.byId.get(key)?.s ?? key)}`
  }

  return (
    <>
      <PageHeader
        title="Mistake Notebook"
        zh="错题本"
        lead="Every error from every module, classified. A mistake closes automatically the next time you recall that item correctly in the same skill."
        actions={
          view.groups.length > 0 && (
            <Button
              variant="primary"
              size="lg"
              onClick={() =>
                startPractice(navigate, {
                  title: 'Repair session',
                  module: 'mistake-repair',
                  cardIds: view.groups.slice(0, 40).map((g) => `${g.itemId}::${g.skill}`),
                })
              }
            >
              Repair {Math.min(40, view.groups.length)} items
            </Button>
          )
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented label="Status" value={show} onChange={setShow} options={[{ value: 'open', label: 'Open' }, { value: 'all', label: 'All history' }]} />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setKind('all')} className={`rounded-xs border px-2.5 py-1 text-xs ${kind === 'all' ? 'border-ink bg-ink text-bg' : 'border-line text-ink-2'}`}>
            All
          </button>
          {[...view.byKind].map(([k, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-xs border px-2.5 py-1 text-xs ${kind === k ? 'border-ink bg-ink text-bg' : 'border-line text-ink-2'}`}
            >
              {MISTAKE_LABEL[k]} · {n}
            </button>
          ))}
        </div>
      </div>

      {view.groups.length === 0 ? (
        <EmptyState title={show === 'open' ? 'No open mistakes' : 'No mistakes recorded yet'}>Mistakes from lessons, reviews, writing, listening and games are collected here automatically.</EmptyState>
      ) : (
        <>
          <SectionTitle>{view.groups.length} items</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {view.groups.map((g) => {
              const last = g.list[0]!
              const confused = [...new Set(g.list.map((m) => m.confusedWith).filter(Boolean))] as string[]
              return (
                <li key={`${g.itemId}${g.skill}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Link to={link(g.itemId)} className="hanzi min-w-16 text-2xl text-ink hover:text-accent">
                    {label(g.itemId)}
                  </Link>
                  <Tag>{g.skill}</Tag>
                  <span className="text-sm text-ink-2">{MISTAKE_LABEL[last.kind]}</span>
                  {confused.length > 0 && (
                    <span className="text-sm text-ink-3">
                      confused with{' '}
                      {confused.map((c) => (
                        <Link key={c} to={[...c].length === 1 ? `/confusion?c=${encodeURIComponent(label(g.itemId))}&d=${encodeURIComponent(c)}` : `/vocabulary/${encodeURIComponent(c)}`} className="hanzi text-ink hover:text-accent">
                          {c}{' '}
                        </Link>
                      ))}
                    </span>
                  )}
                  {last.detail && <span className="text-xs text-ink-3">“{last.detail}”</span>}
                  <span className="ml-auto text-xs text-ink-3">
                    {g.list.length}× · last {new Date(last.at).toLocaleDateString()} · {last.module}
                  </span>
                  {!last.resolved && (
                    <button
                      type="button"
                      className="text-xs text-accent hover:underline"
                      onClick={() =>
                        void db.mistakes
                          .where('itemId')
                          .equals(g.itemId)
                          .filter((m) => m.skill === g.skill)
                          .modify({ resolved: 1 })
                      }
                    >
                      Mark resolved
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
