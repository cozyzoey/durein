import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { savePerson } from '@/features/people-manage/api/actions'
import { type Membership, MembershipEditor, type UnitOption } from '@/features/people-manage/ui/membership-editor'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { ActionForm } from '@/shared/ui/action-form'
import { Badge } from '@/shared/ui/badge'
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
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-bold">사람 추가</h2>
        <ActionForm action={savePerson} submit="추가">
          <Input name="name" placeholder="이름" className="h-11 w-40 text-base" required aria-label="이름" />
          <Input name="title" placeholder="직분 (집사, 권사…)" className="h-11 w-48 text-base" aria-label="직분" />
        </ActionForm>
      </section>
      <form key={q} className="flex gap-2" action="/people">
        <Input name="q" defaultValue={q} placeholder="이름 찾기" className="h-11 text-base" aria-label="이름 찾기" />
      </form>
      <ul className="flex flex-col">
        {people.map((person) => (
          <li key={person.id} className="border-b py-2">
            <ActionForm action={savePerson} submit="저장" className="flex-nowrap">
              <input type="hidden" name="id" value={person.id} />
              <Input
                name="name"
                defaultValue={person.name}
                className="h-11 min-w-0 flex-1 text-base"
                aria-label="이름"
              />
              <Input
                name="title"
                defaultValue={person.title ?? ''}
                placeholder="직분"
                className="h-11 w-28 text-base"
                aria-label="직분"
              />
              <select
                name="active"
                defaultValue={person.active ? 'on' : 'off'}
                className="bg-background h-11 rounded-md border px-2 text-base"
                aria-label="활동"
              >
                <option value="on">활동</option>
                <option value="off">쉼</option>
              </select>
            </ActionForm>
            {!person.active && <Badge variant="outline">쉼</Badge>}
            <MembershipEditor personId={person.id} memberships={person.memberships} units={units} />
          </li>
        ))}
      </ul>
    </div>
  )
}
