import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { useDictionary } from '@/data/hooks'
import { db, type Skill } from '@/db/db'
import { parseItem } from '@/db/learning'
import { allCardsWithR, forecast } from '@/db/progress'
import { useSettings } from '@/db/settings'
import { isLeech } from '@/domain/mastery'
import { Hanzi } from '@/design/chinese'
import { Button, ButtonLink, EmptyState, PageHeader, SectionTitle, Spinner, Stat, Tag } from '@/design/ui'
import { BarSpark } from '@/features/analytics/charts'
import { SKILL_PROMPT } from './ReviewCard'
import { startPractice } from './ReviewSession'

export default function ReviewCenter() {
  const dict = useDictionary()
  const settings = useSettings()
  const navigate = useNavigate()
  const data = useLiveQuery(async () => {
    const now = Date.now()
    const cards = await allCardsWithR(now)
    const history = await db.reviews.orderBy('at').reverse().limit(40).toArray()
    return { now, cards, history }
  }, [])

  const d = useMemo(() => {
    if (!data) return null
    const studied = data.cards.filter((c) => c.band !== 'new')
    const due = studied.filter((c) => c.due <= data.now && !c.suspended)
    const bySkill = new Map<Skill, number>()
    for (const c of due) bySkill.set(c.skill, (bySkill.get(c.skill) ?? 0) + 1)
    const leeches = studied.filter((c) => isLeech(c.card)).sort((a, b) => b.card.lapses - a.card.lapses)
    const avgR = studied.length ? studied.reduce((s, c) => s + c.r, 0) / studied.length : 0
    return { studied, due, bySkill, leeches, avgR, fc: forecast(data.cards, 30, data.now) }
  }, [data])

  if (!data || !d) return <Spinner />

  const label = (itemId: string) => {
    const { kind, key } = parseItem(itemId)
    return kind === 'word' ? (dict.byId.get(key)?.s ?? key) : key
  }
  const linkOf = (itemId: string) => {
    const { kind, key } = parseItem(itemId)
    return kind === 'char' ? `/characters/${encodeURIComponent(key)}` : `/vocabulary/${encodeURIComponent(dict.byId.get(key)?.s ?? key)}`
  }

  return (
    <>
      <PageHeader
        title="Review Center"
        zh="复习中心"
        lead={`FSRS schedules every skill card separately, aiming for ${Math.round(settings.retention * 100)}% recall when a card comes due. Lowest recall probability goes first.`}
        actions={
          <ButtonLink to="/review/session" variant="primary" size="lg">
            Review {Math.min(d.due.length, settings.dailyReviewLimit)} due
          </ButtonLink>
        }
      />
      <div className="grid gap-8 sm:grid-cols-4">
        <Stat label="Due now" value={d.due.length} hint={d.due.length > settings.dailyReviewLimit ? `limit ${settings.dailyReviewLimit}/session` : undefined} />
        <Stat label="Cards studied" value={d.studied.length} />
        <Stat label="Average recall now" value={`${Math.round(d.avgR * 100)}%`} hint="estimated by FSRS" />
        <Stat label="Leeches" value={d.leeches.length} hint="forgotten 4+ times" />
      </div>

      <section className="mt-10">
        <SectionTitle>Due by skill</SectionTitle>
        {d.due.length === 0 ? (
          <p className="text-sm text-ink-3">Nothing due.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {[...d.bySkill].map(([sk, n]) => (
              <Button
                key={sk}
                onClick={() =>
                  startPractice(navigate, {
                    title: `${SKILL_PROMPT[sk]} reviews`,
                    module: 'review',
                    cardIds: d.due.filter((c) => c.skill === sk).sort((a, b) => a.r - b.r).slice(0, settings.dailyReviewLimit).map((c) => c.id),
                  })
                }
              >
                {SKILL_PROMPT[sk]} <Tag>{n}</Tag>
              </Button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <SectionTitle>Forecast · next 30 days</SectionTitle>
        <BarSpark values={d.fc} label="Reviews due per day for the next 30 days" height={90} />
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <SectionTitle
            aside={
              d.leeches.length > 0 && (
                <button
                  type="button"
                  className="text-xs text-accent hover:underline"
                  onClick={() => startPractice(navigate, { title: 'Leech drill', module: 'review-leeches', cardIds: d.leeches.slice(0, 30).map((c) => c.id) })}
                >
                  Drill them
                </button>
              )
            }
          >
            Repeatedly forgotten
          </SectionTitle>
          {d.leeches.length === 0 ? (
            <EmptyState title="No leeches">Cards forgotten four or more times appear here, with a focused drill.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {d.leeches.slice(0, 15).map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2">
                  <Link to={linkOf(c.itemId)} className="hanzi text-xl text-ink hover:text-accent">
                    {label(c.itemId)}
                  </Link>
                  <Tag>{SKILL_PROMPT[c.skill]}</Tag>
                  <span className="ml-auto text-xs text-ink-3">
                    forgotten {c.card.lapses}× · {Math.round(c.r * 100)}% now
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionTitle>Recent reviews</SectionTitle>
          {data.history.length === 0 ? (
            <p className="text-sm text-ink-3">No reviews yet.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {data.history.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-1.5">
                  <Link to={linkOf(r.itemId)} className="w-20 truncate hover:text-accent">
                    <Hanzi text={label(r.itemId)} colored={false} />
                  </Link>
                  <span className="text-ink-3">{SKILL_PROMPT[r.skill]}</span>
                  <span className={['', 'text-cinnabar', 'text-gold', 'text-jade', 'text-ink'][r.rating]}>{['', 'Again', 'Hard', 'Good', 'Easy'][r.rating]}</span>
                  <span className="ml-auto text-xs text-ink-3">{new Date(r.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
