import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { useDictionary } from '@/data/hooks'
import { db } from '@/db/db'
import { parseItem } from '@/db/learning'
import { AudioButton, Hanzi, Pinyin } from '@/design/chinese'
import { EmptyState, PageHeader, SectionTitle, Segmented, Spinner } from '@/design/ui'

export default function PersonalDictionary() {
  const dict = useDictionary()
  const [tab, setTab] = useState<'saved' | 'notes' | 'sentences'>('saved')
  const data = useLiveQuery(async () => ({
    bookmarks: await db.bookmarks.orderBy('addedAt').reverse().toArray(),
    notes: await db.notes.orderBy('updatedAt').reverse().toArray(),
    sentences: await db.sentences.orderBy('addedAt').reverse().toArray(),
  }))
  if (!data) return <Spinner />

  const describe = (itemId: string) => {
    const { kind, key } = parseItem(itemId.replace(/^mnemonic:/, ''))
    if (kind === 'word') {
      const w = dict.byId.get(key)
      return w ? { label: w.s, w, link: `/vocabulary/${encodeURIComponent(w.s)}`, gloss: w.m[0] } : { label: key, link: '#', gloss: '' }
    }
    const c = dict.chars.get(key)
    return { label: key, link: `/characters/${encodeURIComponent(key)}`, gloss: c?.d ?? '', py: c?.p[0] }
  }

  return (
    <>
      <PageHeader title="Personal Dictionary" zh="我的词典" lead="Everything you saved, annotated or mined — stored only on this device and included in backups." />
      <Segmented
        label="Section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'saved', label: `Saved (${data.bookmarks.length})` },
          { value: 'notes', label: `Notes & mnemonics (${data.notes.length})` },
          { value: 'sentences', label: `Sentences (${data.sentences.length})` },
        ]}
      />
      <div className="mt-6">
        {tab === 'saved' &&
          (data.bookmarks.length === 0 ? (
            <EmptyState title="Nothing saved yet">Use the Save button on any character or word page.</EmptyState>
          ) : (
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {data.bookmarks.map((b) => {
                const d = describe(b.itemId)
                return (
                  <li key={b.itemId} className="flex items-center gap-3 border-b border-line py-2.5">
                    <Link to={d.link} className="hover:text-accent">
                      {'w' in d && d.w ? <Hanzi text={d.w.s} numeric={d.w.n} className="text-2xl" /> : <span className="hanzi text-2xl">{d.label}</span>}
                    </Link>
                    {'w' in d && d.w && <Pinyin marked={d.w.p} numeric={d.w.n} className="text-sm text-ink-3" />}
                    <span className="ml-auto max-w-[50%] truncate text-sm text-ink-3">{d.gloss}</span>
                  </li>
                )
              })}
            </ul>
          ))}
        {tab === 'notes' &&
          (data.notes.length === 0 ? (
            <EmptyState title="No notes yet">Character and word pages have a notes box and a mnemonic builder.</EmptyState>
          ) : (
            <ul className="space-y-4">
              {data.notes.map((n) => {
                const d = describe(n.itemId)
                return (
                  <li key={n.itemId} className="border-b border-line pb-4">
                    <SectionTitle aside={<span className="text-xs text-ink-3">{new Date(n.updatedAt).toLocaleDateString()}</span>}>
                      <Link to={d.link} className="hanzi text-base text-ink normal-case hover:text-accent">
                        {d.label}
                      </Link>{' '}
                      {n.itemId.startsWith('mnemonic:') ? '· mnemonic' : '· note'}
                    </SectionTitle>
                    <p className="text-sm whitespace-pre-wrap text-ink-2">{n.text}</p>
                  </li>
                )
              })}
            </ul>
          ))}
        {tab === 'sentences' &&
          (data.sentences.length === 0 ? (
            <EmptyState title="No saved sentences">Save sentences with the bookmark icon next to any example, or from Cinema Mode subtitles.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {data.sentences.map((s) => (
                <li key={s.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p lang="zh-CN" className="hanzi text-xl text-ink">
                      {s.zh}
                    </p>
                    {s.en && <p className="text-sm text-ink-2">{s.en}</p>}
                    <p className="text-[11px] text-ink-3">{s.source}</p>
                  </div>
                  <AudioButton text={s.zh} size="sm" />
                  <button type="button" className="text-xs text-ink-3 hover:text-cinnabar" onClick={() => void db.sentences.delete(s.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </>
  )
}
