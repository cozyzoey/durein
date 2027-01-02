import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { loadPeople as readPeople } from '@/features/people-manage/api/load-people.server'
import { PeopleTable } from '@/features/people-manage/ui/people-table'
import { seoulToday } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { canEdit } from '@durein/platform/viewer'
import { guardPage } from '@durein/platform/viewer.server'

const loadPeople = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/people', 'people')
  return { ...(await readPeople(supabase, seoulToday())), canEditDuties: canEdit(viewer, 'serving') }
})

export const Route = createFileRoute('/_app/people/')({
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' && search.q.trim() ? { q: search.q.trim().slice(0, 30) } : {},
  loader: () => loadPeople(),
  head: () => pageHead('사람'),
  component: PeoplePage,
})

function PeoplePage() {
  const { people, units, duties, canEditDuties } = Route.useLoaderData()
  const { q = '' } = Route.useSearch()
  return <PeopleTable people={people} units={units} duties={duties} canEditDuties={canEditDuties} startQuery={q} />
}
