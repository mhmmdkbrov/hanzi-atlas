import { ButtonLink, EmptyState, PageHeader } from '@/design/ui'
import { MODULES } from './modules'

const WHY: Record<string, string> = {
  grammar:
    'Grammar lessons need carefully written, checked explanations and exercises for each HSK level. They have not been written yet, and we will not ship machine-generated grammar content. Until then, Sentence Builder lets you practise word order with real sentences.',
  conversation:
    'Situational dialogues need natural, reviewed dialogue scripts. They are not written yet. Until then, Speaking Lab offers shadowing with real example sentences.',
}

export function PlannedModule({ id }: { id: string }) {
  const m = MODULES.find((x) => x.id === id)
  if (!m)
    return (
      <EmptyState title="Page not found" action={<ButtonLink to="/">Go to the dashboard</ButtonLink>}>
        This address does not exist in the app.
      </EmptyState>
    )
  return (
    <>
      <PageHeader title={m.label} zh={m.zh} lead={m.blurb} />
      <EmptyState title="Not built yet" action={<ButtonLink to="/">Back to today’s plan</ButtonLink>}>
        <p>{WHY[id] ?? 'This module is on the roadmap.'}</p>
        <p className="mt-2">See IMPLEMENTATION_PLAN.md in the repository for status.</p>
      </EmptyState>
    </>
  )
}
