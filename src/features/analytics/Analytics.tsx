import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type MistakeKind, type Skill } from '@/db/db'
import { localDate } from '@/db/learning'
import { allCardsWithR, summariseSkills } from '@/db/progress'
import { useSettings } from '@/db/settings'
import { EmptyState, Meter, PageHeader, SectionTitle, Spinner, Stat } from '@/design/ui'
import { MISTAKE_LABEL } from '@/features/mistakes/MistakeNotebook'
import { BarSpark } from './charts'

const SKILLS: Skill[] = ['recognition', 'recall', 'pinyin', 'tone', 'listening', 'writing']

export default function Analytics() {
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const since = Date.now() - 30 * 86_400_000
    return {
      cards: await allCardsWithR(),
      reviews: await db.reviews.where('at').above(since).toArray(),
      days: await db.days.toArray(),
      mistakes: await db.mistakes.toArray(),
      writing: await db.writing.orderBy('at').toArray(),
    }
  }, [])

  const d = useMemo(() => {
    if (!data) return null
    const labels: string[] = []
    const perDay: number[] = []
    const minutes: number[] = []
    const dayMap = new Map(data.days.map((x) => [x.date, x]))
    for (let i = 29; i >= 0; i--) {
      const t = Date.now() - i * 86_400_000
      const k = localDate(t)
      labels.push(new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))
      perDay.push(dayMap.get(k)?.reviews ?? 0)
      minutes.push(Math.round((dayMap.get(k)?.ms ?? 0) / 60000))
    }
    // true retention: share of reviews of graduated cards (state 2) answered without "Again"
    const mature = data.reviews.filter((r) => r.state === 2)
    const trueRet = mature.length ? mature.filter((r) => r.rating > 1).length / mature.length : null
    const bySkill = new Map<Skill, { n: number; ok: number }>()
    for (const r of mature) {
      const s = bySkill.get(r.skill) ?? { n: 0, ok: 0 }
      s.n++
      if (r.rating > 1) s.ok++
      bySkill.set(r.skill, s)
    }
    const mk = new Map<MistakeKind, number>()
    for (const m of data.mistakes) mk.set(m.kind, (mk.get(m.kind) ?? 0) + 1)
    // writing trend: average mismatches per attempt in chunks of 10
    const chunks: number[] = []
    for (let i = 0; i < data.writing.length; i += 10) {
      const c = data.writing.slice(i, i + 10)
      chunks.push(Math.round((c.reduce((s, w) => s + w.mistakes, 0) / c.length) * 10) / 10)
    }
    return {
      labels,
      perDay,
      minutes,
      trueRet,
      mature: mature.length,
      bySkill,
      skills: summariseSkills(data.cards),
      mk: [...mk].sort((a, b) => b[1] - a[1]),
      chunks: chunks.slice(-20),
      totalMin: Math.round(data.days.reduce((s, x) => s + x.ms, 0) / 60000),
    }
  }, [data])

  if (!data || !d) return <Spinner />
  if (!data.cards.length)
    return (
      <>
        <PageHeader title="Analytics" zh="统计" />
        <EmptyState title="No learning data yet">Complete a lesson on the Learning Path to see your statistics.</EmptyState>
      </>
    )

  return (
    <>
      <PageHeader title="Analytics" zh="统计" lead="Measured from your own review history. All numbers stay on this device." />
      <div className="grid gap-8 sm:grid-cols-4">
        <Stat label="Reviews · 30 days" value={data.reviews.length} />
        <Stat
          label="True retention"
          value={d.trueRet === null ? '—' : `${Math.round(d.trueRet * 100)}%`}
          hint={d.trueRet === null ? 'needs graduated cards' : `target ${Math.round(settings.retention * 100)}% · ${d.mature} mature reviews`}
        />
        <Stat label="Study time" value={`${d.totalMin} min`} hint="active answering time" />
        <Stat label="Mistakes logged" value={data.mistakes.length} hint={`${data.mistakes.filter((m) => !m.resolved).length} open`} />
      </div>

      <section className="mt-10">
        <SectionTitle>Reviews per day · last 30 days</SectionTitle>
        <BarSpark values={d.perDay} labels={d.labels} label="Reviews per day for the last 30 days" height={90} />
      </section>
      <section className="mt-8">
        <SectionTitle>Minutes per day</SectionTitle>
        <BarSpark values={d.minutes} labels={d.labels} label="Minutes studied per day for the last 30 days" height={60} unit="min" />
      </section>

      <section className="mt-10">
        <SectionTitle>By skill</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-ink-3">
              <tr>
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">Studied</th>
                <th className="py-2 font-medium">Solid + mastered</th>
                <th className="py-2 font-medium">Recall now (FSRS)</th>
                <th className="py-2 font-medium">True retention · 30d</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {SKILLS.map((sk) => {
                const s = d.skills[sk]
                const studied = s.total - s.new
                const tr = d.bySkill.get(sk)
                return (
                  <tr key={sk}>
                    <td className="py-2 text-ink">{sk}</td>
                    <td className="py-2 tabular-nums">{studied}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <span className="w-10 tabular-nums">{s.solid + s.mastered}</span>
                        <span className="w-32">
                          <Meter value={studied ? (s.solid + s.mastered) / studied : 0} label={`${sk} solid share`} tone="jade" />
                        </span>
                      </div>
                    </td>
                    <td className="py-2 tabular-nums">{studied ? `${Math.round(s.avgR * 100)}%` : '—'}</td>
                    <td className="py-2 tabular-nums">{tr ? `${Math.round((tr.ok / tr.n) * 100)}% (${tr.n})` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <SectionTitle>Mistakes by type</SectionTitle>
          {d.mk.length === 0 ? (
            <p className="text-sm text-ink-3">No mistakes yet.</p>
          ) : (
            <ul className="space-y-2">
              {d.mk.map(([k, n]) => (
                <li key={k}>
                  <div className="flex justify-between text-sm">
                    <span className="text-ink-2">{MISTAKE_LABEL[k]}</span>
                    <span className="text-ink-3 tabular-nums">{n}</span>
                  </div>
                  <Meter value={n / d.mk[0]![1]} label={MISTAKE_LABEL[k]} tone="cinnabar" />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionTitle>Handwriting · mismatches per attempt (groups of 10)</SectionTitle>
          {d.chunks.length < 2 ? (
            <p className="text-sm text-ink-3">Needs at least 11 handwriting attempts.</p>
          ) : (
            <BarSpark values={d.chunks} labels={d.chunks.map((_, i) => `attempts ${i * 10 + 1}–${i * 10 + 10}`)} label="Average stroke mismatches per attempt" height={70} unit="mismatches" />
          )}
        </section>
      </div>
    </>
  )
}
