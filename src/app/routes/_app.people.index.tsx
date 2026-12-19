import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { savePerson } from '@/features/people-manage/api/actions'
import type { Membership, UnitOption } from '@/features/people-manage/ui/membership-editor'
import { PeopleTable } from '@/features/people-manage/ui/people-table'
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
          'id, kind, active_to, unit_names(name, valid_from), unit_members(id, person_id, is_leader, valid_from, valid_to)',
        )
        .or(`active_to.is.null,active_to.gte.${today}`),
    ])
    const unitRows = (units ?? []) as unknown as UnitRow[]
    const memberships = new Map<string, Membership[]>()
    const options: UnitOption[] = []
    for (const unit of unitRows) {
      const name = currentName(unit.unit_names, today)
      options.push({ key: unit.id, id: unit.id, name, hint: KIND_HINTS[unit.kind] })
      for (const m of unit.unit_members) {
        if (m.valid_from > today || (m.valid_to && m.valid_to < today)) continue
        const list = memberships.get(m.person_id) ?? []
        list.push({ id: m.id, unitName: name, kind: unit.kind, isLeader: m.is_leader })
        memberships.set(m.person_id, list)
      }
    }
    const people = (data ?? []) as { id: string; name: string; title: string | null; active: boolean }[]
    return {
      units: options.sort((a, b) => a.name.localeCompare(b.name)),
      people: people.map((p) => ({ ...p, memberships: memberships.get(p.id) ?? [] })),
    }
  })

type UnitRow = {
  id: string
  kind: string
  unit_names: { name: string; valid_from: string }[]
  unit_members: { id: string; person_id: string; is_leader: boolean; valid_from: string; valid_to: string | null }[]
}

const KIND_HINTS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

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
          <Input
            name="title"
            placeholder="직분"
            className="h-11 w-28 text-base md:text-base"
            aria-label="새 사람 직분"
          />
        </ActionForm>
      </div>
      <PeopleTable people={people} units={units} />
    </div>
  )
}
