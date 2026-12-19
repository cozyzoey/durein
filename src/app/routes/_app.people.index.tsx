import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { savePerson } from '@/features/people-manage/api/actions'
import { TITLES } from '@/features/people-manage/model/titles'
import { PeopleTable, type UnitChoice } from '@/features/people-manage/ui/people-table'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { ActionForm } from '@/shared/ui/action-form'
import { Input } from '@/shared/ui/input'

const loadPeople = createServerFn()
  .validator((q: string) => String(q))
  .handler(async ({ data: q }) => {
    const { supabase } = await guardPage('/people', 'editor')
    let request = supabase.from('people').select('id, name, title, active').order('name').limit(500)
    if (q) request = request.ilike('name', `%${q.replace(/[%_]/g, '')}%`)
    const today = seoulToday()
    const [{ data }, { data: units }] = await Promise.all([
      request,
      supabase
        .from('units')
        .select(
          'id, kind, parent_id, active_to, unit_names(name, valid_from), unit_members(person_id, valid_from, valid_to)',
        )
        .in('kind', ['team', 'department'])
        .or(`active_to.is.null,active_to.gte.${today}`),
    ])
    const unitRows = (units ?? []) as unknown as UnitRow[]
    const placement = new Map<string, { departmentId: string | null; teamId: string | null }>()
    const options: UnitChoice[] = []
    for (const unit of unitRows) {
      options.push({
        id: unit.id,
        kind: unit.kind,
        parentId: unit.parent_id,
        name: currentName(unit.unit_names, today),
      })
      for (const m of unit.unit_members) {
        if (m.valid_from > today || (m.valid_to && m.valid_to < today)) continue
        const current = placement.get(m.person_id) ?? { departmentId: null, teamId: null }
        if (unit.kind === 'department') current.departmentId = unit.id
        else current.teamId = unit.id
        placement.set(m.person_id, current)
      }
    }
    const people = (data ?? []) as { id: string; name: string; title: string | null; active: boolean }[]
    return {
      units: options.sort((a, b) => a.name.localeCompare(b.name)),
      people: people.map((p) => ({ ...p, ...(placement.get(p.id) ?? { departmentId: null, teamId: null }) })),
    }
  })

type UnitRow = {
  id: string
  kind: 'team' | 'department'
  parent_id: string | null
  unit_names: { name: string; valid_from: string }[]
  unit_members: { person_id: string; valid_from: string; valid_to: string | null }[]
}

function currentName(names: { name: string; valid_from: string }[], on: string) {
  const sorted = [...names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
  return (sorted.find((n) => n.valid_from <= on) ?? sorted.at(-1))?.name ?? '이름 없음'
}

export const Route = createFileRoute('/_app/people/')({
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' && search.q.trim() ? { q: search.q.trim().slice(0, 30) } : {},
  loaderDeps: ({ search }) => ({ q: search.q ?? '' }),
  loader: ({ deps }) => loadPeople({ data: deps.q }),
  head: () => pageHead('사람'),
  component: PeoplePage,
})

function PeoplePage() {
  const { people, units } = Route.useLoaderData()
  const { q = '' } = Route.useSearch()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <form key={q} action="/people" className="flex items-center gap-3">
          <Input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="이름 찾기"
            className="h-11 w-56 text-base md:text-base"
            aria-label="이름 찾기"
          />
          <span className="text-muted-foreground whitespace-nowrap">{people.length}명</span>
        </form>
        <ActionForm action={savePerson} submit="추가" className="items-center">
          <Input
            name="name"
            placeholder="새 사람 이름"
            className="h-11 w-40 text-base md:text-base"
            required
            aria-label="새 사람 이름"
          />
          <select
            name="title"
            defaultValue=""
            className="bg-background h-11 rounded-md border px-2 text-base"
            aria-label="새 사람 직분"
          >
            <option value="">직분 없음</option>
            {TITLES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </ActionForm>
      </div>
      <PeopleTable people={people} units={units} />
    </div>
  )
}
