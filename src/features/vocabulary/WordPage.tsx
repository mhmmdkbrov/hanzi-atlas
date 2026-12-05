import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router'
import { Star } from 'lucide-react'
import { useDictionary, useSentences } from '@/data/hooks'
import type { WordRecord } from '@/data/types'
import { db } from '@/db/db'
import { ensureCards, itemSkills, wordItem } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { BAND_LABEL } from '@/domain/mastery'
import { AudioButton, Hanzi, HskBadges, Pinyin } from '@/design/chinese'
import { Button, ButtonLink, EmptyState, Meter, PageHeader, SectionTitle, Tag } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'
import { NotesBox } from '@/features/personal/NotesBox'
import { startPractice } from '@/features/review/ReviewSession'

const POS: Record<string, string> = {
  n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', m: 'numeral', q: 'measure word', r: 'pronoun', p: 'preposition', c: 'conjunction',
  u: 'particle', y: 'modal particle', e: 'interjection', t: 'time word', f: 'locative', s: 'place word', nr: 'person name', ns: 'place name',
  nz: 'proper noun', vn: 'verbal noun', an: 'adjectival noun', ad: 'adverbial adjective', vd: 'verb-adverb', i: 'idiom', l: 'fixed expression', b: 'distinguishing word', z: 'descriptive word', o: 'onomatopoeia', g: 'morpheme', h: 'prefix', k: 'suffix',
}

export default function WordPage() {
  const { simp = '' } = useParams()
  const dict = useDictionary()
  const recs = dict.bySimp.get(simp) ?? []
  if (!recs.length)
    return (
      <EmptyState title={`“${simp}” is not in the vocabulary data`} action={<ButtonLink to={`/vocabulary?q=${encodeURIComponent(simp)}`}>Search for it</ButtonLink>}>
        Only words from the supported HSK lists are included.
      </EmptyState>
    )
  return (
    <>
      {recs.map((w, i) => (
        <WordEntry key={w.id} w={w} first={i === 0} multi={recs.length > 1} />
      ))}
    </>
  )
}

function WordEntry({ w, first, multi }: { w: WordRecord; first: boolean; multi: boolean }) {
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const navigate = useNavigate()
  const itemId = wordItem(w.id)
  const skills = useLiveQuery(() => itemSkills(itemId), [itemId])
  const bookmarked = useLiveQuery(() => db.bookmarks.get(itemId), [itemId])
  const sentences = bank.byWord.get(w.s) ?? []
  const related = [...new Set([...w.s].flatMap((c) => dict.wordsByChar.get(c) ?? []))]
    .filter((o) => o.s !== w.s)
    .sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9))
    .slice(0, 12)
  const wordSkills = settings.skills.filter((s) => s !== 'writing')

  return (
    <article className={first ? '' : 'mt-16 border-t-2 border-line pt-10'}>
      <PageHeader
        title={w.s}
        zh={w.t !== w.s ? `繁 ${w.t}` : undefined}
        lead={multi ? `One of several pronunciations of ${w.s}.` : undefined}
        actions={
          <>
            <Button
              variant={bookmarked ? 'primary' : 'outline'}
              aria-pressed={!!bookmarked}
              onClick={async () => (bookmarked ? db.bookmarks.delete(itemId) : db.bookmarks.put({ itemId, addedAt: Date.now() }))}
            >
              <Star size={16} /> {bookmarked ? 'Saved' : 'Save'}
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                await ensureCards(itemId, wordSkills)
                startPractice(navigate, { title: `Practise ${w.s}`, module: 'vocabulary', cardIds: wordSkills.map((s) => `${itemId}::${s}`) })
              }}
            >
              Practise
            </Button>
          </>
        }
      />
      <div className="grid gap-10 lg:grid-cols-[300px_1fr]">
        <div className="space-y-5">
          <div className="text-center">
            <Hanzi text={w.s} numeric={w.n} className="text-7xl" />
            <div className="mt-3 flex items-center justify-center gap-2">
              <Pinyin marked={w.p} numeric={w.n} className="text-2xl" />
              <AudioButton text={w.s} />
              <AudioButton text={w.s} rate={0.55} label={`${w.s} slowly`} />
            </div>
            <p className="mt-2 text-xs text-ink-3">numeric: {w.n}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            <HskBadges lv={w.lv} />
            {w.pos.map((p) => (
              <Tag key={p}>{POS[p] ?? p}</Tag>
            ))}
            {w.amb && <Tag tone="gold">pronunciation not specified by one source</Tag>}
          </div>
          <div className="border-t border-line pt-4">
            <SectionTitle>Characters</SectionTitle>
            <ul className="space-y-2">
              {[...w.s].map((c, i) => {
                const cr = dict.chars.get(c)
                return (
                  <li key={i}>
                    <Link to={`/characters/${encodeURIComponent(c)}`} className="flex items-center gap-3 rounded-xs px-2 py-1 hover:bg-surface-2">
                      <span className="hanzi text-3xl text-ink">{c}</span>
                      <span className="text-sm">
                        <span className="pinyin block text-ink-2">{cr?.p.join(', ')}</span>
                        <span className="text-ink-3">{cr?.d ?? '—'}</span>
                      </span>
                      {cr?.sc && <span className="ml-auto text-xs text-ink-3">{cr.sc} str.</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="border-t border-line pt-4">
            <SectionTitle>Your mastery</SectionTitle>
            {!skills?.length ? (
              <p className="text-sm text-ink-3">Not studied yet.</p>
            ) : (
              <ul className="space-y-2">
                {skills.map((s) => (
                  <li key={s.skill}>
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-2">{s.skill}</span>
                      <span className="text-ink-3">
                        {BAND_LABEL[s.band]} · {Math.round(s.r * 100)}%
                      </span>
                    </div>
                    <Meter value={s.r} label={`${s.skill} recall`} tone={s.r < 0.8 ? 'cinnabar' : 'jade'} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-10">
          <section>
            <SectionTitle>Meanings</SectionTitle>
            {w.m.length ? (
              <ol className="list-inside list-decimal space-y-1.5 text-lg text-ink marker:text-sm marker:text-ink-3">
                {w.m.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-3">Definition missing in the source data. This is reported in the data validation report.</p>
            )}
            {w.cl && w.cl.length > 0 && <p className="mt-3 text-sm text-ink-2">Measure word: {w.cl.join(', ')}</p>}
            {w.u && <p className="mt-2 text-sm text-ink-2">Usage given by the HSK list: {w.u}</p>}
            {w.v && <p className="mt-2 text-sm text-ink-2">Also listed as: {w.v.join(', ')}</p>}
            <p className="mt-3 text-xs text-ink-3">Source: CC-CEDICT (CC BY-SA 4.0) via complete-hsk-vocabulary.</p>
          </section>

          <section>
            <SectionTitle aside={<span className="text-xs text-ink-3">{sentences.length} found</span>}>Example sentences</SectionTitle>
            {sentences.length === 0 ? (
              <p className="text-sm text-ink-3">No example sentence in the bundled Tatoeba subset uses this word on its own.</p>
            ) : (
              <ul className="space-y-6">
                {sentences.slice(0, 6).map((s) => (
                  <li key={s.id}>
                    <SentenceView s={s} highlight={w.s} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {related.length > 0 && (
            <section>
              <SectionTitle>Related words (shared characters)</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link to={`/vocabulary/${encodeURIComponent(r.s)}`} className="flex items-baseline gap-2 rounded-xs border border-line bg-surface px-3 py-1.5 hover:border-ink">
                      <span className="hanzi text-lg text-ink">{r.s}</span>
                      <span className="max-w-40 truncate text-xs text-ink-3">{r.m[0]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-3">Synonyms, antonyms and collocations are not in the bundled data yet, so they are not shown.</p>
            </section>
          )}

          <section>
            <SectionTitle>Hear it in real speech</SectionTitle>
            <p className="text-sm text-ink-2">
              Search native-speaker video clips on{' '}
              <a className="text-accent underline" href={`https://youglish.com/pronounce/${encodeURIComponent(w.s)}/chinese`} target="_blank" rel="noreferrer noopener">
                YouGlish
              </a>{' '}
              (external site), or in your own subtitle files in <Link to={`/cinema?q=${encodeURIComponent(w.s)}`} className="text-accent underline">Cinema Mode</Link>.
            </p>
          </section>

          <section>
            <SectionTitle>Personal notes</SectionTitle>
            <NotesBox itemId={itemId} />
          </section>
        </div>
      </div>
    </article>
  )
}
