import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router'
import { Star } from 'lucide-react'
import { useDictionary, useSentences } from '@/data/hooks'
import { CONFUSABLES } from '@/data/confusables'
import { db } from '@/db/db'
import { charItem, ensureCards, itemSkills } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { similarChars } from '@/domain/distractors'
import { BAND_LABEL } from '@/domain/mastery'
import { stripTones } from '@/domain/pinyin'
import { AudioButton, Hanzi, HskBadges, Pinyin } from '@/design/chinese'
import { Button, ButtonLink, EmptyState, Meter, PageHeader, SectionTitle, Segmented, Tag } from '@/design/ui'
import { SentenceView } from '@/features/sentences/SentenceView'
import { WriterBox, type WriterHandle } from '@/features/writing/WriterBox'
import { charSkills } from '@/features/learn/lesson'
import { startPractice } from '@/features/review/ReviewSession'
import { Breakdown, Etymology, MnemonicBuilder } from './parts'
import { NotesBox } from '@/features/personal/NotesBox'

export default function CharacterPage() {
  const { char = '' } = useParams()
  const dict = useDictionary()
  const bank = useSentences()
  const settings = useSettings()
  const navigate = useNavigate()
  const c = dict.chars.get(char)
  const itemId = charItem(char)
  const skills = useLiveQuery(() => itemSkills(itemId), [itemId])
  const bookmarked = useLiveQuery(() => db.bookmarks.get(itemId), [itemId])
  const writingHist = useLiveQuery(() => db.writing.where('char').equals(char).reverse().sortBy('at'), [char])
  const ref = useRef<WriterHandle>(null)
  const [speed, setSpeed] = useState(1)
  useEffect(() => setSpeed(1), [char])

  if (!c)
    return (
      <EmptyState title={`“${char}” is not in the character data`} action={<ButtonLink to="/characters">Character Lab</ButtonLink>}>
        Hanzi Atlas ships characters used in the supported HSK lists and their components. Others are not included yet.
      </EmptyState>
    )

  const words = (dict.wordsByChar.get(char) ?? []).slice().sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9))
  const sentences = (bank.byWord.get(char) ?? []).concat(...words.slice(0, 3).map((w) => bank.byWord.get(w.s) ?? [])).slice(0, 4)
  const similar = similarChars(dict, char, 8)
  const notesFor = CONFUSABLES.filter((p) => p.a === char || p.b === char)
  const homophones = [...dict.chars.values()]
    .filter((o) => o.c !== char && Object.keys(o.lv).length && o.p.some((p) => c.p.some((q) => stripTones(p) === stripTones(q))))
    .slice(0, 12)
  const trad = dict.bySimp.get(char)?.find((w) => w.t !== w.s)?.t

  return (
    <>
      <PageHeader
        title={`Character ${char}`}
        zh={c.p.join(' · ')}
        lead={c.d ?? 'No learner definition in the source data.'}
        actions={
          <>
            <Button
              variant={bookmarked ? 'primary' : 'outline'}
              onClick={async () => (bookmarked ? db.bookmarks.delete(itemId) : db.bookmarks.put({ itemId, addedAt: Date.now() }))}
              aria-pressed={!!bookmarked}
            >
              <Star size={16} /> {bookmarked ? 'Saved' : 'Save'}
            </Button>
            {c.st && (
              <Button
                variant="primary"
                onClick={async () => {
                  await ensureCards(itemId, charSkills(dict, char, settings.skills))
                  startPractice(navigate, { title: `Practise ${char}`, module: 'character-lab', cardIds: charSkills(dict, char, settings.skills).map((s) => `${itemId}::${s}`) })
                }}
              >
                Practise
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <div className="text-center">
            {c.st ? (
              <>
                <WriterBox ref={ref} char={char} mode="demo" speed={speed} size={300} />
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="primary" onClick={() => ref.current?.animate()}>
                    Animate strokes
                  </Button>
                  <Button size="sm" onClick={() => ref.current?.loop()}>
                    Loop
                  </Button>
                  <Segmented label="Speed" value={speed} onChange={setSpeed} options={[{ value: 0.5, label: '½×' }, { value: 1, label: '1×' }, { value: 2, label: '2×' }]} />
                </div>
                <ButtonLink to={`/writing?char=${encodeURIComponent(char)}`} variant="quiet" size="sm" className="mt-2">
                  Practise writing →
                </ButtonLink>
              </>
            ) : (
              <div className="hanzi text-[10rem] leading-none text-ink">{char}</div>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
            <dt className="text-ink-3">Pinyin</dt>
            <dd className="flex items-center gap-2">
              <span className="pinyin text-ink">{c.p.join(', ') || '—'}</span>
              <AudioButton text={char} size="sm" />
            </dd>
            <dt className="text-ink-3">Strokes</dt>
            <dd className="text-ink">{c.sc ?? '—'}</dd>
            <dt className="text-ink-3">Radical</dt>
            <dd>
              {c.r ? (
                <Link className="hanzi text-ink hover:text-accent" to={`/radicals?r=${encodeURIComponent(c.r)}`}>
                  {c.r}
                </Link>
              ) : (
                '—'
              )}
            </dd>
            {trad && (
              <>
                <dt className="text-ink-3">Traditional</dt>
                <dd className="hanzi text-ink">{trad}</dd>
              </>
            )}
            <dt className="text-ink-3">Curricula</dt>
            <dd>
              <HskBadges lv={c.lv} />
              {c.h21 && (
                <span className="mt-1 block text-xs text-ink-3">
                  HSK 2021 char list: L{c.h21.r}
                  {c.h21.w ? ` · handwriting L${c.h21.w}` : ''}
                </span>
              )}
            </dd>
          </dl>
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
                        {BAND_LABEL[s.band]} · {Math.round(s.r * 100)}% · {s.card?.card.lapses ?? 0} lapses
                      </span>
                    </div>
                    <Meter value={s.r} label={`${s.skill} recall`} tone={s.r < 0.8 ? 'cinnabar' : 'jade'} />
                  </li>
                ))}
              </ul>
            )}
            {writingHist && writingHist.length > 0 && (
              <p className="mt-3 text-xs text-ink-3">
                Handwriting: {writingHist.length} attempt{writingHist.length === 1 ? '' : 's'}, last {writingHist[0]!.mistakes} stroke mistakes · average{' '}
                {(writingHist.reduce((s, w) => s + w.mistakes, 0) / writingHist.length).toFixed(1)} per attempt.
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-10">
          <section>
            <SectionTitle>Components</SectionTitle>
            <Breakdown c={c} dict={dict} />
          </section>
          <section>
            <SectionTitle>Origin</SectionTitle>
            <Etymology c={c} />
          </section>
          <section>
            <SectionTitle>Mnemonic</SectionTitle>
            <MnemonicBuilder c={c} dict={dict} />
          </section>
          <section>
            <SectionTitle aside={<span className="text-xs text-ink-3">{words.length} in the dataset</span>}>Words with {char}</SectionTitle>
            {words.length === 0 ? (
              <p className="text-sm text-ink-3">No curriculum words contain this character (it appears as a component).</p>
            ) : (
              <ul className="grid gap-x-6 sm:grid-cols-2">
                {words.slice(0, 16).map((w) => (
                  <li key={w.id} className="flex items-baseline gap-3 border-b border-line py-2">
                    <Link to={`/vocabulary/${encodeURIComponent(w.s)}`} className="hover:text-accent">
                      <Hanzi text={w.s} numeric={w.n} className="text-xl" />
                    </Link>
                    <Pinyin marked={w.p} numeric={w.n} className="text-sm text-ink-3" />
                    <span className="ml-auto max-w-[50%] truncate text-xs text-ink-3">{w.m[0] ?? '—'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {sentences.length > 0 && (
            <section>
              <SectionTitle>Example sentences</SectionTitle>
              <ul className="space-y-5">
                {sentences.map((s) => (
                  <li key={s.id}>
                    <SentenceView s={s} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <SectionTitle aside={<Link to={`/confusion?c=${encodeURIComponent(char)}`} className="text-xs text-accent hover:underline">Compare in Confusion Lab</Link>}>
              Looks similar
            </SectionTitle>
            {notesFor.map((n) => (
              <p key={n.a + n.b} className="mb-2 text-sm text-ink-2">
                <Tag tone="gold">
                  {n.a} / {n.b}
                </Tag>{' '}
                {n.note}
              </p>
            ))}
            {similar.length === 0 ? (
              <p className="text-sm text-ink-3">No close look-alikes found.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {similar.map((s) => (
                  <li key={s.c}>
                    <Link to={`/characters/${encodeURIComponent(s.c)}`} className="flex flex-col items-center rounded-xs border border-line bg-surface px-3 py-2 hover:border-ink">
                      <span className="hanzi text-2xl text-ink">{s.c}</span>
                      <span className="text-[10px] text-ink-3">{s.d?.split(/[;,]/)[0]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {homophones.length > 0 && (
            <section>
              <SectionTitle>Same syllable (any tone)</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {homophones.map((h) => (
                  <li key={h.c}>
                    <Link to={`/characters/${encodeURIComponent(h.c)}`} className="flex items-baseline gap-1 rounded-xs border border-line px-2 py-1 hover:border-ink">
                      <span className="hanzi text-lg text-ink">{h.c}</span>
                      <span className="pinyin text-xs text-ink-3">{h.p[0]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <SectionTitle>Personal notes</SectionTitle>
            <NotesBox itemId={itemId} />
          </section>
        </div>
      </div>
    </>
  )
}
