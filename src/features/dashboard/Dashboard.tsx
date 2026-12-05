import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { ArrowRight, Flame, ShieldAlert } from 'lucide-react'
import { useCurricula, useDictionary } from '@/data/hooks'
import { db, type Skill } from '@/db/db'
import { localDate, parseItem } from '@/db/learning'
import { allCardsWithR, atRisk, forecast, medianSecondsPerReview, startedItems, streak, summariseSkills, weakestItems } from '@/db/progress'
import { updateSettings, useSettings } from '@/db/settings'
import { levelProgress, newWordQueue } from '@/domain/curriculum'
import { planSession } from '@/domain/planner'
import { Hanzi, Pinyin } from '@/design/chinese'
import { Button, ButtonLink, Card, EmptyState, Meter, Notice, PageHeader, SectionTitle, Segmented, Spinner, Stat, Tag } from '@/design/ui'
import { CurriculumPicker, statusTag } from '@/features/settings/CurriculumPicker'
import { BarSpark } from '@/features/analytics/charts'

const SKILL_LABEL: Record<Skill, string> = {
  recognition: 'Recognition',
  recall: 'Meaning → hanzi',
  pinyin: 'Pinyin recall',
  listening: 'Listening',
  writing: 'Handwriting',
  tone: 'Tones',
}

export default function Dashboard() {
  const settings = useSettings()
  const dict = useDictionary()
  const { curricula } = useCurricula()
  const settingsLoaded = useLiveQuery(() => db.settings.get('main').then((s) => s ?? null), [])

  const data = useLiveQuery(async () => {
    const now = Date.now()
    const cards = await allCardsWithR(now)
    const today = await db.days.get(localDate(now))
    const recentMistakes = await db.mistakes.where('at').above(now - 14 * 86_400_000).toArray()
    const lastDays = await db.days.orderBy('date').reverse().limit(14).toArray()
    return {
      now,
      cards,
      today,
      repairItems: new Set(recentMistakes.filter((m) => !m.resolved).map((m) => m.itemId)).size,
      streak: await streak(now),
      lastDays,
      secPerReview: await medianSecondsPerReview(),
    }
  }, [])

  const [minutes, setMinutes] = useState<number | null>(null)
  const sessionMinutes = minutes ?? settings.sessionMinutes

  const derived = useMemo(() => {
    if (!data) return null
    const started = startedItems(data.cards)
    const due = data.cards.filter((c) => c.band !== 'new' && c.due <= data.now && !c.suspended)
    const queue = newWordQueue(dict, settings.curriculum, settings.levels, started)
    const solid = new Set<string>()
    const byItem = new Map<string, number>()
    for (const c of data.cards) if (c.band === 'solid' || c.band === 'mastered') byItem.set(c.itemId, (byItem.get(c.itemId) ?? 0) + 1)
    for (const [id, n] of byItem) if (n >= 2) solid.add(id)
    return {
      started,
      due,
      queue,
      skills: summariseSkills(data.cards),
      weakChars: weakestItems(data.cards, 'char', 10),
      risk: atRisk(data.cards, data.now, 8),
      forecast: forecast(data.cards, 14, data.now),
      levels: levelProgress(dict, settings.curriculum, started, solid),
    }
  }, [data, dict, settings.curriculum, settings.levels])

  if (settingsLoaded === undefined || !data || !derived) return <Spinner label="Preparing today" />

  if (!settingsLoaded?.onboarded) return <Onboarding />

  const cur = curricula.find((c) => c.id === settings.curriculum)!
  const plan = planSession({
    minutes: sessionMinutes,
    dueCount: Math.min(derived.due.length, settings.dailyReviewLimit),
    repairItems: data.repairItems,
    newCandidates: derived.queue,
    dailyNew: settings.dailyNew,
    newToday: data.today?.newItems ?? 0,
    ...(data.secPerReview ? { secPerReview: data.secPerReview } : {}),
  })
  const first = plan.blocks[0]
  const backupStale = !settings.lastBackupAt || data.now - settings.lastBackupAt > 14 * 86_400_000
  const dateStr = new Date(data.now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <>
      <PageHeader
        title="Today"
        zh="今日"
        lead={
          <span className="flex flex-wrap items-center gap-2">
            <span>{dateStr}</span>
            <span aria-hidden>·</span>
            <Link to="/settings" className="underline decoration-line underline-offset-4 hover:text-ink">
              {cur.shortName} level {settings.levels.join(', ')}
            </Link>
            {statusTag(cur)}
          </span>
        }
        actions={
          first ? (
            <ButtonLink to={first.to} variant="primary" size="lg">
              Continue learning <ArrowRight size={18} />
            </ButtonLink>
          ) : null
        }
      />

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[1.45fr_1fr]">
        {/* Plan */}
        <section aria-labelledby="plan-h">
          <SectionTitle
            aside={
              <Segmented
                label="Session length"
                value={sessionMinutes}
                onChange={(v) => {
                  setMinutes(v)
                  void updateSettings({ sessionMinutes: v as 15 | 30 | 60 | 90 | 120 })
                }}
                options={[15, 30, 60, 90, 120].map((m) => ({ value: m, label: `${m}′` }))}
              />
            }
          >
            <span id="plan-h">Recommended session</span>
          </SectionTitle>
          {plan.blocks.length === 0 ? (
            <EmptyState title="Nothing scheduled right now">
              No reviews are due and today’s new words are done. Try the Writing Studio, a Reading Room passage, or raise your daily new-word limit in Settings.
            </EmptyState>
          ) : (
            <ol className="divide-y divide-line border-y border-line">
              {plan.blocks.map((b, i) => (
                <li key={b.kind} className="flex items-center gap-4 py-4">
                  <span className="hanzi w-6 text-center text-xl text-ink-3">{'一二三四五'[i]}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink">{b.title}</div>
                    <div className="truncate text-sm text-ink-3">{b.detail}</div>
                  </div>
                  <span className="text-sm text-ink-3 tabular-nums">~{b.minutes} min</span>
                  <ButtonLink to={b.to} size="sm" variant={i === 0 ? 'primary' : 'outline'}>
                    Start
                  </ButtonLink>
                </li>
              ))}
            </ol>
          )}
          {plan.note && <p className="mt-3 text-sm text-ink-3">{plan.note}</p>}
          <p className="mt-2 text-xs text-ink-3">
            Planned from due reviews, recent mistakes, your daily limit and time. Estimates use your measured pace
            {data.secPerReview ? ` (${data.secPerReview.toFixed(0)} s per review)` : ' once you have 20+ reviews'}.
          </p>
        </section>

        {/* At a glance */}
        <section aria-label="At a glance" className="grid grid-cols-2 content-start gap-x-6 gap-y-8">
          <Stat label="Due now" value={derived.due.length} hint={`${derived.forecast[1] ?? 0} tomorrow`} />
          <Stat label="New today" value={`${data.today?.newItems ?? 0}/${settings.dailyNew}`} hint={`${derived.queue.length} left in selected levels`} />
          <Stat
            label="Streak"
            value={
              <span className="inline-flex items-center gap-2">
                {data.streak.current}
                <Flame size={20} className={data.streak.todayDone ? 'text-cinnabar' : 'text-ink-3'} aria-hidden />
              </span>
            }
            hint={data.streak.todayDone ? `best ${data.streak.best} · done today` : `best ${data.streak.best} · not yet today`}
          />
          <Stat label="Items studied" value={derived.started.size} hint={`${data.today?.reviews ?? 0} reviews today`} />
          <div className="col-span-2">
            <div className="mb-2 text-xs tracking-wide text-ink-3 uppercase">Reviews due · next 14 days</div>
            <BarSpark values={derived.forecast} label="Review forecast for the next 14 days" />
          </div>
        </section>
      </div>

      {backupStale && derived.started.size > 0 && (
        <div className="mt-10">
          <Notice tone="warn">
            <span className="inline-flex items-center gap-2 font-medium text-ink">
              <ShieldAlert size={16} aria-hidden /> Your progress lives only in this browser.
            </span>{' '}
            Clearing site data or browser storage deletes it.{' '}
            <Link className="underline" to="/settings#backup">
              Export a backup
            </Link>{' '}
            regularly.
          </Notice>
        </div>
      )}

      <hr className="rule my-10" />

      <div className="grid gap-10 lg:grid-cols-3">
        <section aria-labelledby="skills-h" className="lg:col-span-1">
          <SectionTitle>
            <span id="skills-h">Skills</span>
          </SectionTitle>
          <ul className="space-y-3">
            {(Object.keys(SKILL_LABEL) as Skill[]).map((sk) => {
              const s = derived.skills[sk]
              const studied = s.total - s.new
              const strong = s.solid + s.mastered
              return (
                <li key={sk}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-ink">{SKILL_LABEL[sk]}</span>
                    <span className="text-ink-3 tabular-nums">{studied ? `${strong}/${studied} solid · ${Math.round(s.avgR * 100)}% recall` : 'not started'}</span>
                  </div>
                  <Meter value={studied ? strong / studied : 0} label={`${SKILL_LABEL[sk]} strength`} tone={s.avgR > 0 && s.avgR < 0.8 ? 'cinnabar' : 'jade'} />
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-ink-3">Each skill is tracked separately: recognising a word does not mark it as writable.</p>
        </section>

        <section aria-labelledby="weak-h">
          <SectionTitle aside={<Link to="/writing?queue=weak" className="text-xs text-accent hover:underline">Practise</Link>}>
            <span id="weak-h">Weak characters</span>
          </SectionTitle>
          {derived.weakChars.length === 0 ? (
            <p className="text-sm text-ink-3">None yet — characters show up here when their recall drops or you forget them.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {derived.weakChars.map((w) => {
                const c = parseItem(w.itemId).key
                return (
                  <li key={w.itemId}>
                    <Link
                      to={`/characters/${encodeURIComponent(c)}`}
                      className="flex h-14 w-14 flex-col items-center justify-center rounded-xs border border-line bg-surface hover:border-cinnabar"
                      title={`${c}: ${Math.round(w.minR * 100)}% recall (${w.skill}), ${w.lapses} lapses`}
                    >
                      <span className="hanzi text-2xl text-ink">{c}</span>
                      <span className="text-[10px] text-cinnabar tabular-nums">{Math.round(w.minR * 100)}%</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="risk-h">
          <SectionTitle>
            <span id="risk-h">At risk of forgetting</span>
          </SectionTitle>
          {derived.risk.length === 0 ? (
            <p className="text-sm text-ink-3">Nothing slipping. Items appear here before they become due, when recall is fading.</p>
          ) : (
            <ul className="divide-y divide-line">
              {derived.risk.map((c) => {
                const { kind, key } = parseItem(c.itemId)
                const w = kind === 'word' ? dict.byId.get(key) : undefined
                const label = w?.s ?? key
                return (
                  <li key={c.id} className="flex items-center gap-3 py-2">
                    <Link to={kind === 'char' ? `/characters/${encodeURIComponent(key)}` : `/vocabulary/${encodeURIComponent(label)}`} className="hanzi text-lg text-ink hover:text-accent">
                      {w ? <Hanzi text={w.s} numeric={w.n} /> : label}
                    </Link>
                    {w && <Pinyin marked={w.p} numeric={w.n} className="text-sm text-ink-3" />}
                    <span className="ml-auto flex items-center gap-2 text-xs text-ink-3">
                      <Tag>{c.skill}</Tag>
                      <span className="tabular-nums">{Math.round(c.r * 100)}%</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <hr className="rule my-10" />

      <section aria-labelledby="hsk-h">
        <SectionTitle aside={<Link to="/settings" className="text-xs text-accent hover:underline">Change curriculum</Link>}>
          <span id="hsk-h">{cur.shortName} progress</span>
        </SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {derived.levels.map((l) => {
            const meta = cur.levels.find((x) => x.level === l.level)
            return (
              <Card key={l.level} className="p-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-serif text-lg text-ink">Level {l.level}</span>
                  {settings.levels.includes(l.level) && <Tag tone="jade">studying</Tag>}
                </div>
                <div className="mt-3 space-y-2 text-xs text-ink-3">
                  <div className="flex justify-between">
                    <span>started</span>
                    <span className="tabular-nums">
                      {l.started}/{l.total}
                    </span>
                  </div>
                  <Meter value={l.started / l.total} label={`Level ${l.level} started`} />
                  <div className="flex justify-between">
                    <span>solid</span>
                    <span className="tabular-nums">{l.solid}</span>
                  </div>
                  <Meter value={l.solid / l.total} label={`Level ${l.level} solid`} tone="jade" />
                  {meta && meta.entries !== meta.officialCumulative && (
                    <p className="pt-1">
                      Source list: {meta.entries} of {meta.officialCumulative} official entries (cumulative).
                    </p>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      <DailyChallenge weakChar={derived.weakChars[0] ? parseItem(derived.weakChars[0].itemId).key : undefined} />
    </>
  )
}

function DailyChallenge({ weakChar }: { weakChar?: string | undefined }) {
  const settings = useSettings()
  void settings
  return (
    <section aria-labelledby="ch-h" className="mt-10">
      <SectionTitle>
        <span id="ch-h">Daily challenge</span>
      </SectionTitle>
      <Card className="flex flex-wrap items-center gap-6 p-5">
        <span className="seal h-14 w-14 rounded-xs text-2xl">{weakChar ?? '写'}</span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">{weakChar ? `Write ${weakChar} three times from memory without hints.` : 'Write five characters you know from memory.'}</p>
          <p className="text-sm text-ink-3">Chosen from your weakest handwriting; graded by stroke matching in the Writing Studio.</p>
        </div>
        <ButtonLink to={weakChar ? `/writing?char=${encodeURIComponent(weakChar)}&mode=recall` : '/writing?mode=recall'}>Take the challenge</ButtonLink>
      </Card>
    </section>
  )
}

function Onboarding() {
  return (
    <>
      <PageHeader
        title="Welcome to Hanzi Atlas"
        zh="欢迎"
        lead="A private Mandarin study space. Everything you learn is stored only in this browser — no account, no tracking, no AI."
      />
      <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle>1 · Choose a curriculum and level</SectionTitle>
          <CurriculumPicker />
        </section>
        <section className="space-y-6">
          <div>
            <SectionTitle>2 · How it works</SectionTitle>
            <ul className="space-y-3 text-sm text-ink-2">
              <li>
                <span className="font-medium text-ink">Separate skills.</span> Recognition, meaning recall, pinyin, listening, tones and handwriting each have their own schedule.
              </li>
              <li>
                <span className="font-medium text-ink">FSRS scheduling.</span> Reviews arrive just before you would forget.
              </li>
              <li>
                <span className="font-medium text-ink">Real data, labelled.</span> Dictionary, stroke and sentence sources are listed in Settings → Data sources. Gaps are shown, never invented.
              </li>
            </ul>
          </div>
          <Button variant="primary" size="lg" onClick={() => void updateSettings({ onboarded: true })}>
            Start learning
          </Button>
        </section>
      </div>
    </>
  )
}
