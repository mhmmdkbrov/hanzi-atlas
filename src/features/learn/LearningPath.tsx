import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { useCurricula, useDictionary } from '@/data/hooks'
import type { WordRecord } from '@/data/types'
import { db } from '@/db/db'
import { localDate } from '@/db/learning'
import { useSettings } from '@/db/settings'
import { newWordQueue } from '@/domain/curriculum'
import { curriculumWords } from '@/data/load'
import { Hanzi, Pinyin } from '@/design/chinese'
import { Button, EmptyState, PageHeader, SectionTitle, Segmented, Spinner, Tag } from '@/design/ui'
import { LessonRunner } from './LessonRunner'

export default function LearningPath() {
  const dict = useDictionary()
  const { curricula } = useCurricula()
  const settings = useSettings()
  const [lesson, setLesson] = useState<WordRecord[] | null>(null)
  const [size, setSize] = useState<number | null>(null)

  const state = useLiveQuery(async () => {
    const rows = await db.cards.toArray()
    const started = new Set(rows.filter((r) => r.card.state !== 0).map((r) => r.itemId))
    const today = await db.days.get(localDate(Date.now()))
    return { started, newToday: today?.newItems ?? 0 }
  }, [])

  const queue = useMemo(
    () => (state ? newWordQueue(dict, settings.curriculum, settings.levels, state.started) : []),
    [dict, settings.curriculum, settings.levels, state],
  )
  const pool = useMemo(() => curriculumWords(dict, settings.curriculum, settings.levels), [dict, settings.curriculum, settings.levels])

  if (!state) return <Spinner />
  const cur = curricula.find((c) => c.id === settings.curriculum)!
  const remainingToday = Math.max(0, settings.dailyNew - state.newToday)
  const batch = size ?? Math.max(1, Math.min(5, remainingToday || 3))

  if (lesson)
    return (
      <>
        <PageHeader title="Lesson" zh="新课" lead={lesson.map((w) => w.s).join(' · ')} actions={<Button variant="quiet" onClick={() => setLesson(null)}>Leave lesson</Button>} />
        <LessonRunner words={lesson} pool={pool} onDone={() => setLesson(null)} />
      </>
    )

  return (
    <>
      <PageHeader
        title="Learning Path"
        zh="学习路径"
        lead={
          <>
            New words from {cur.shortName} level {settings.levels.join(', ')}, in order of level and frequency. Each lesson introduces characters (with stroke order and
            tracing) before the word, then checks every skill once so each gets its own schedule.
          </>
        }
      />

      {queue.length === 0 ? (
        <EmptyState title="You have started every word in the selected levels" action={<Link to="/settings" className="text-accent underline">Add a level</Link>}>
          Keep reviewing — or add the next level in Settings.
        </EmptyState>
      ) : (
        <section className="mb-10 flex flex-wrap items-center gap-4 border-y border-line py-5">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-ink">
              Next lesson: {queue.slice(0, batch).map((w) => w.s).join(' · ')}
            </p>
            <p className="text-sm text-ink-3">
              {remainingToday > 0
                ? `${remainingToday} of your ${settings.dailyNew} daily new words left today.`
                : `Daily limit of ${settings.dailyNew} reached — you can still continue; reviews will grow accordingly.`}
            </p>
          </div>
          <Segmented label="Words per lesson" value={batch} onChange={setSize} options={[1, 3, 5, 8].map((n) => ({ value: n, label: `${n}` }))} />
          <Button variant="primary" size="lg" onClick={() => setLesson(queue.slice(0, batch))}>
            Start lesson
          </Button>
        </section>
      )}

      <SectionTitle aside={<span className="text-xs text-ink-3">{queue.length} not started</span>}>Up next</SectionTitle>
      <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {queue.slice(0, 30).map((w, k) => (
          <li key={w.id} className="flex items-center gap-3 border-b border-line py-2.5">
            <span className="w-6 text-right text-xs text-ink-3 tabular-nums">{k + 1}</span>
            <Link to={`/vocabulary/${encodeURIComponent(w.s)}`} className="hover:text-accent">
              <Hanzi text={w.s} numeric={w.n} className="text-xl" />
            </Link>
            <Pinyin marked={w.p} numeric={w.n} className="text-sm text-ink-3" />
            <span className="ml-auto max-w-[45%] truncate text-xs text-ink-3">{w.m[0] ?? '—'}</span>
            <Tag>L{w.lv[settings.curriculum]}</Tag>
          </li>
        ))}
      </ul>
    </>
  )
}
