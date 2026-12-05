import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import type { Dictionary } from '@/data/load'
import type { CharRecord } from '@/data/types'
import { db } from '@/db/db'
import { Button, Tag } from '@/design/ui'

const IDC: Record<string, string> = {
  '⿰': 'left–right',
  '⿱': 'top–bottom',
  '⿲': 'left–middle–right',
  '⿳': 'top–middle–bottom',
  '⿴': 'full enclosure',
  '⿵': 'enclosed from above',
  '⿶': 'enclosed from below',
  '⿷': 'enclosed from the left',
  '⿸': 'enclosed from the upper left',
  '⿹': 'enclosed from the upper right',
  '⿺': 'enclosed from the lower left',
  '⿻': 'overlaid',
}

export function structureOf(c: CharRecord): string | null {
  if (!c.dc) return null
  return IDC[c.dc[0]!] ?? null
}

export function componentsOf(c: CharRecord): string[] {
  if (!c.dc) return []
  return [...c.dc].filter((x) => !(x in IDC))
}

/** Decomposition with component meanings. Unknown components (？) are shown as such. */
export function Breakdown({ c, dict }: { c: CharRecord; dict: Dictionary }) {
  const parts = componentsOf(c)
  const structure = structureOf(c)
  if (!parts.length || (parts.length === 1 && parts[0] === c.c))
    return <p className="text-sm text-ink-3">No decomposition: {c.c} is treated as a single component in the source data.</p>
  return (
    <div>
      {structure && <p className="mb-3 text-sm text-ink-3">Structure: {structure}</p>}
      <ul className="flex flex-wrap gap-3">
        {parts.map((p, i) => {
          const pc = dict.chars.get(p)
          const isSemantic = c.e?.type === 'pictophonetic' && c.e.semantic === p
          const isPhonetic = c.e?.type === 'pictophonetic' && c.e.phonetic === p
          return (
            <li key={`${p}${i}`} className="flex min-w-28 items-center gap-3 rounded-xs border border-line bg-surface px-3 py-2">
              {p === '？' ? (
                <span className="hanzi text-3xl text-ink-3" title="Component not identified in the source data">
                  ？
                </span>
              ) : (
                <Link to={`/characters/${encodeURIComponent(p)}`} className="hanzi text-3xl text-ink hover:text-accent">
                  {p}
                </Link>
              )}
              <span className="text-xs">
                <span className="block text-ink-2">{pc?.d ?? (p === '？' ? 'unidentified' : 'no definition')}</span>
                {pc?.p[0] && <span className="pinyin block text-ink-3">{pc.p[0]}</span>}
                {isSemantic && <Tag tone="jade">meaning</Tag>}
                {isPhonetic && <Tag tone="gold">sound</Tag>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function Etymology({ c }: { c: CharRecord }) {
  if (!c.e) return <p className="text-sm text-ink-3">No etymology recorded for {c.c} in the source data.</p>
  const kind = { ideographic: 'Ideographic (compound meaning)', pictographic: 'Pictographic', pictophonetic: 'Phono-semantic' }[c.e.type]
  return (
    <div className="text-sm">
      <p className="text-ink">
        <span className="font-medium">{kind}.</span>{' '}
        {c.e.type === 'pictophonetic' && (
          <>
            {c.e.semantic && (
              <>
                <span className="hanzi">{c.e.semantic}</span> suggests the meaning
              </>
            )}
            {c.e.semantic && c.e.phonetic && '; '}
            {c.e.phonetic && (
              <>
                <span className="hanzi">{c.e.phonetic}</span> suggests the sound
              </>
            )}
            .{' '}
          </>
        )}
        {c.e.hint}
      </p>
      <p className="mt-2 text-xs text-ink-3">
        Reference etymology from Make Me a Hanzi (derived from Unihan / CJKlib). It is a learning aid, not a verified scholarly account of the character’s history.
      </p>
    </div>
  )
}

/**
 * Mnemonic support without fabrication: shows component meanings as building
 * blocks, and lets the learner write and keep their own mnemonic (stored as a note).
 */
export function MnemonicBuilder({ c, dict }: { c: CharRecord; dict: Dictionary }) {
  const itemId = `char:${c.c}`
  const note = useLiveQuery(() => db.notes.get(`mnemonic:${itemId}`), [itemId])
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  useEffect(() => setDraft(note?.text ?? ''), [note?.text])
  const parts = componentsOf(c).filter((p) => p !== '？' && p !== c.c)
  return (
    <div>
      {parts.length > 0 && (
        <p className="mb-3 text-sm text-ink-2">
          Building blocks:{' '}
          {parts.map((p, i) => (
            <span key={i}>
              {i > 0 && ' + '}
              <span className="hanzi text-ink">{p}</span> <span className="text-ink-3">({dict.chars.get(p)?.d?.split(/[;,]/)[0] ?? '?'})</span>
            </span>
          ))}{' '}
          → <span className="hanzi text-ink">{c.c}</span> <span className="text-ink-3">({c.d?.split(/[;,]/)[0] ?? '?'})</span>
        </p>
      )}
      {!editing && note?.text ? (
        <div className="rounded-xs border-l-2 border-gold bg-gold/5 px-4 py-3">
          <div className="mb-1 flex items-center gap-2">
            <Tag tone="gold">your mnemonic</Tag>
          </div>
          <p className="text-sm whitespace-pre-wrap text-ink">{note.text}</p>
          <Button size="sm" variant="quiet" className="mt-2 -ml-3" onClick={() => setEditing(true)}>
            Edit
          </Button>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (draft.trim()) await db.notes.put({ itemId: `mnemonic:${itemId}`, text: draft.trim(), updatedAt: Date.now() })
            else await db.notes.delete(`mnemonic:${itemId}`)
            setEditing(false)
          }}
        >
          <label htmlFor={`mn-${c.c}`} className="mb-1 block text-xs text-ink-3">
            Invent a short image or story linking the parts to the meaning. Mnemonics are memory aids, not history.
          </label>
          <textarea
            id={`mn-${c.c}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="w-full rounded-xs border border-line bg-surface p-3 text-sm text-ink outline-none focus:border-ink"
            placeholder={parts.length >= 2 ? `e.g. a scene with ${parts.join(' and ')}…` : 'Your memory hook…'}
          />
          <div className="mt-2 flex gap-2">
            <Button type="submit" size="sm" variant="primary">
              Save mnemonic
            </Button>
            {editing && (
              <Button size="sm" variant="quiet" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
