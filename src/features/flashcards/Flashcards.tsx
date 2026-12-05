import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router'
import { useCurricula, useDictionary } from '@/data/hooks'
import { curriculumWords } from '@/data/load'
import { db, type Skill } from '@/db/db'
import { charItem, wordItem } from '@/db/learning'
import { allCardsWithR } from '@/db/progress'
import { useSettings } from '@/db/settings'
import { isLeech } from '@/domain/mastery'
import { Button, Card, cx, EmptyState, PageHeader, SectionTitle, Segmented, Spinner, Tag } from '@/design/ui'
import { startPractice } from '@/features/review/ReviewSession'

type DeckKey = string // 'level:N' | 'bookmarks' | 'difficult' | 'deck:<id>'

const CARD_TYPES: { skill: Skill; label: string; desc: string; kinds: ('word' | 'char')[] }[] = [
  { skill: 'recognition', label: 'Character → meaning', desc: 'See hanzi, recall meaning and sound, self-grade.', kinds: ['word', 'char'] },
  { skill: 'recall', label: 'Meaning → character', desc: 'See the meaning, recall the hanzi.', kinds: ['word'] },
  { skill: 'pinyin', label: 'Character → pinyin', desc: 'Type pinyin with tones; checked automatically.', kinds: ['word'] },
  { skill: 'tone', label: 'Tone recognition', desc: 'Pick each syllable’s tone; checked automatically.', kinds: ['word'] },
  { skill: 'listening', label: 'Audio → word', desc: 'Hear it, recall it (needs a Mandarin voice).', kinds: ['word'] },
  { skill: 'writing', label: 'Handwriting', desc: 'Write each character from memory; stroke-checked.', kinds: ['char'] },
]

export default function Flashcards() {
  const dict = useDictionary()
  const { curricula } = useCurricula()
  const settings = useSettings()
  const navigate = useNavigate()
  const [deck, setDeck] = useState<DeckKey>(`level:${settings.levels[0] ?? 1}`)
  const [skill, setSkill] = useState<Skill>('recognition')
  const [count, setCount] = useState(20)
  const [order, setOrder] = useState<'weakest' | 'new-first' | 'random'>('weakest')
  const decks = useLiveQuery(() => db.decks.toArray(), [])
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), [])
  const cards = useLiveQuery(() => allCardsWithR(), [])
  const cur = curricula.find((c) => c.id === settings.curriculum)!

  const itemIds: string[] = useMemo(() => {
    if (!decks || !bookmarks || !cards) return []
    if (deck.startsWith('level:')) {
      const lvl = Number(deck.slice(6))
      return curriculumWords(dict, settings.curriculum, [lvl]).map((w) => wordItem(w.id))
    }
    if (deck === 'bookmarks') return bookmarks.map((b) => b.itemId)
    if (deck === 'difficult') {
      const weak = cards.filter((c) => c.band !== 'new' && (isLeech(c.card) || c.r < 0.8 || c.card.lapses >= 2))
      return [...new Set(weak.map((c) => c.itemId))]
    }
    const d = decks.find((x) => `deck:${x.id}` === deck)
    return d?.itemIds ?? []
  }, [deck, decks, bookmarks, cards, dict, settings.curriculum])

  const type = CARD_TYPES.find((t) => t.skill === skill)!

  // map items to the card ids for this skill (words → chars for handwriting)
  const cardIds = useMemo(() => {
    const ids = new Set<string>()
    for (const it of itemIds) {
      if (skill === 'writing') {
        const chars = it.startsWith('word:') ? [...(dict.byId.get(it.slice(5))?.s ?? '')] : [it.slice(5)]
        for (const c of chars) if (dict.chars.get(c)?.st) ids.add(`${charItem(c)}::writing`)
      } else if (it.startsWith('word:') || type.kinds.includes('char')) ids.add(`${it}::${skill}`)
    }
    const rByCard = new Map((cards ?? []).map((c) => [c.id, c]))
    let list = [...ids]
    if (order === 'weakest') list.sort((a, b) => (rByCard.get(a)?.r ?? 2) - (rByCard.get(b)?.r ?? 2))
    else if (order === 'new-first') list.sort((a, b) => Number(rByCard.has(a)) - Number(rByCard.has(b)))
    else list = list.sort(() => Math.random() - 0.5)
    return list
  }, [itemIds, skill, dict, cards, order, type.kinds])

  if (!decks || !bookmarks || !cards) return <Spinner />
  const studied = cardIds.filter((id) => cards.some((c) => c.id === id && c.band !== 'new')).length

  return (
    <>
      <PageHeader
        title="Smart Flashcards"
        zh="闪卡"
        lead="Pick a deck and a card type. Every answer updates that skill’s FSRS schedule, so extra practice is never wasted — and never leaks into other skills."
      />
      <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
        <section>
          <SectionTitle>1 · Deck</SectionTitle>
          <ul className="grid gap-1.5">
            {cur.levels.map((l) => (
              <DeckRow key={l.level} active={deck === `level:${l.level}`} onClick={() => setDeck(`level:${l.level}`)} title={`${cur.shortName} level ${l.level}`} meta={`${l.newCount} words`} />
            ))}
            <DeckRow active={deck === 'bookmarks'} onClick={() => setDeck('bookmarks')} title="Saved items" meta={`${bookmarks.length}`} />
            <DeckRow active={deck === 'difficult'} onClick={() => setDeck('difficult')} title="Difficult (auto)" meta="forgotten 2+ times or recall < 80%" />
            {decks.map((d) => (
              <DeckRow
                key={d.id}
                active={deck === `deck:${d.id}`}
                onClick={() => setDeck(`deck:${d.id}`)}
                title={d.name}
                meta={`${d.itemIds.length} items`}
                onDelete={async () => {
                  if (confirm(`Delete deck “${d.name}”? Your progress on its words is kept.`)) {
                    await db.decks.delete(d.id!)
                    setDeck('bookmarks')
                  }
                }}
              />
            ))}
          </ul>
          <NewDeck />
        </section>

        <section>
          <SectionTitle>2 · Card type</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {CARD_TYPES.map((t) => (
              <button
                key={t.skill}
                type="button"
                aria-pressed={skill === t.skill}
                onClick={() => setSkill(t.skill)}
                className={cx('rounded-xs border bg-surface p-3 text-left', skill === t.skill ? 'border-ink' : 'border-line hover:border-ink-3')}
              >
                <span className="block text-sm font-medium text-ink">{t.label}</span>
                <span className="block text-xs text-ink-3">{t.desc}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-3">
            Not available yet: image → vocabulary (no openly licensed illustration set is bundled) and sentence completion (use Reading Room → cloze practice).
          </p>

          <SectionTitle>3 · Session</SectionTitle>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented label="Cards" value={count} onChange={setCount} options={[10, 20, 50, 100].map((n) => ({ value: n, label: `${n}` }))} />
            <Segmented
              label="Order"
              value={order}
              onChange={setOrder}
              options={[
                { value: 'weakest', label: 'Weakest first' },
                { value: 'new-first', label: 'New first' },
                { value: 'random', label: 'Shuffled' },
              ]}
            />
          </div>
          <Card className="mt-5 flex flex-wrap items-center gap-4 p-4">
            <div className="flex-1 text-sm text-ink-2">
              {cardIds.length} cards in this deck for “{type.label}” · {studied} already studied.
            </div>
            <Button
              variant="primary"
              size="lg"
              disabled={!cardIds.length}
              onClick={() => startPractice(navigate, { title: `${type.label}`, module: 'flashcards', cardIds: cardIds.slice(0, count) })}
            >
              Start {Math.min(count, cardIds.length)} cards
            </Button>
          </Card>
          {cardIds.length === 0 && (
            <div className="mt-4">
              <EmptyState title="This deck has no cards of this type">Character-only items can’t be used for word card types, and handwriting needs characters with stroke data.</EmptyState>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function DeckRow({ active, onClick, title, meta, onDelete }: { active: boolean; onClick: () => void; title: string; meta: string; onDelete?: () => void }) {
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={cx('flex min-w-0 flex-1 items-baseline justify-between gap-3 rounded-xs border px-3 py-2 text-left', active ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink-3')}
      >
        <span className="truncate text-sm">{title}</span>
        <span className={cx('shrink-0 text-xs', active ? 'text-bg/70' : 'text-ink-3')}>{meta}</span>
      </button>
      {onDelete && (
        <button type="button" onClick={onDelete} className="px-2 text-xs text-ink-3 hover:text-cinnabar" aria-label={`Delete deck ${title}`}>
          ✕
        </button>
      )}
    </li>
  )
}

function NewDeck() {
  const dict = useDictionary()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const parsed = useMemo(() => {
    const tokens = text.split(/[\s,，、;；/]+/).map((t) => t.trim()).filter(Boolean)
    const found: string[] = []
    const missing: string[] = []
    for (const t of tokens) {
      const w = dict.bySimp.get(t)?.[0]
      if (w) found.push(wordItem(w.id))
      else if ([...t].length === 1 && dict.chars.has(t)) found.push(charItem(t))
      else missing.push(t)
    }
    return { found: [...new Set(found)], missing }
  }, [text, dict])
  if (!open)
    return (
      <Button className="mt-3" size="sm" variant="quiet" onClick={() => setOpen(true)}>
        + New custom deck
      </Button>
    )
  return (
    <form
      className="mt-4 space-y-2 rounded-xs border border-line bg-surface p-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim() || !parsed.found.length) return
        await db.decks.add({ name: name.trim(), itemIds: parsed.found, createdAt: Date.now() })
        setOpen(false)
        setName('')
        setText('')
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Deck name" aria-label="Deck name" className="h-9 w-full rounded-xs border border-line bg-bg px-2 text-sm" />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Words or characters separated by spaces or commas: 天气 下雨 伞"
        aria-label="Deck items"
        className="w-full rounded-xs border border-line bg-bg p-2 text-sm"
      />
      <p className="text-xs text-ink-3">
        {parsed.found.length} recognised
        {parsed.missing.length > 0 && (
          <>
            {' '}
            · not in the dataset: <Tag tone="cinnabar">{parsed.missing.join(' ')}</Tag>
          </>
        )}
      </p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={!name.trim() || !parsed.found.length}>
          Create deck
        </Button>
        <Button size="sm" variant="quiet" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
