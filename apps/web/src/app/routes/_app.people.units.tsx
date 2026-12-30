import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { loadUnits as readUnits } from '@/features/people-manage/api/load-units.server'
import { UnitsTable } from '@/features/people-manage/ui/units-table'
import { seoulToday } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const loadUnits = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/people/units', 'editor')
  return readUnits(supabase, seoulToday())
})

export const Route = createFileRoute('/_app/people/units')({
  loader: () => loadUnits(),
  head: () => pageHead('팀·부서'),
  component: UnitsPage,
})

function UnitsPage() {
  return <UnitsTable {...Route.useLoaderData()} />
}
