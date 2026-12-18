import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { addMember, closeUnit, createUnit, endMembership, renameUnit } from '@/features/people-manage/api/actions'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { useFormAction } from '@/shared/lib/use-form-action'
import { ActionForm } from '@/shared/ui/action-form'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

const KIND_LABELS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

type UnitRow = {
  id: string
  kind: string
  active_from: string | null
  active_to: string | null
  merged_into: string | null
  unit_names: { name: string; valid_from: string }[]
  unit_members: {
    id: string
    valid_from: string
    valid_to: string | null
    is_leader: boolean
    people: { name: string } | null
  }[]
}

function currentName(unit: UnitRow, on: string) {
  return (
    [...unit.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from)).find((n) => n.valid_from <= on)
      ?.name ?? '이름 없음'
  )
}

const loadUnits = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/people/units', 'editor')
  const { data } = await supabase
    .from('units')
    .select(
      'id, kind, active_from, active_to, merged_into, unit_names(name, valid_from), unit_members(id, valid_from, valid_to, is_leader, people(name))',
    )
    .order('kind')
    .order('sort')
  return { today: seoulToday(), units: (data ?? []) as unknown as UnitRow[] }
})

export const Route = createFileRoute('/_app/people/units')({
  loader: () => loadUnits(),
  head: () => pageHead('팀·부서'),
  component: UnitsPage,
})

function UnitsPage() {
  const { today, units } = Route.useLoaderData()
  const endMember = useFormAction(endMembership)
  const active = units.filter((u) => !u.active_to || u.active_to >= today)
  const closed = units.filter((u) => u.active_to && u.active_to < today)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-bold">새 팀·부서</h2>
        <ActionForm action={createUnit} submit="만들기">
          <Input name="name" placeholder="이름" className="h-11 w-40 text-base" required aria-label="이름" />
          <select
            name="kind"
            className="bg-background h-11 rounded-md border px-2 text-base"
            aria-label="종류"
            defaultValue="team"
          >
            <option value="team">팀</option>
            <option value="department">부서</option>
            <option value="group">묶음</option>
          </select>
          <Input name="from" type="date" defaultValue={today} className="h-11 w-44 text-base" aria-label="시작일" />
        </ActionForm>
      </section>
      {active.map((unit) => {
        const name = currentName(unit, today)
        const members = unit.unit_members.filter((m) => !m.valid_to || m.valid_to >= today)
        const history = [...unit.unit_names].sort((a, b) => a.valid_from.localeCompare(b.valid_from))
        return (
          <section key={unit.id} className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{name}</h2>
              <Badge variant="secondary">{KIND_LABELS[unit.kind]}</Badge>
              {history.length > 1 && (
                <span className="text-muted-foreground text-base">
                  이전 이름:{' '}
                  {history
                    .slice(0, -1)
                    .map((h) => h.name)
                    .join(', ')}
                </span>
              )}
            </div>
            <ul className="flex flex-wrap gap-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-1 rounded-full border py-1 pr-1 pl-3 text-base">
                  {m.people?.name}
                  {m.is_leader && <Badge variant="outline">팀장</Badge>}
                  <form action={endMember}>
                    <input type="hidden" name="id" value={m.id} />
                    <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground h-9 text-sm">
                      오늘부로 빼기
                    </Button>
                  </form>
                </li>
              ))}
              {members.length === 0 && <li className="text-muted-foreground text-base">구성원이 없어요.</li>}
            </ul>
            <details className="text-base">
              <summary className="text-muted-foreground flex h-11 cursor-pointer items-center">고치기</summary>
              <div className="flex flex-col gap-4 pt-2">
                <ActionForm action={addMember} submit="구성원 추가">
                  <input type="hidden" name="unit_id" value={unit.id} />
                  <Input name="person" placeholder="이름" className="h-11 w-36 text-base" aria-label="이름" />
                  <Input
                    name="from"
                    type="date"
                    defaultValue={today}
                    className="h-11 w-44 text-base"
                    aria-label="시작일"
                  />
                  <label className="flex h-11 items-center gap-2">
                    <input type="checkbox" name="leader" className="size-5" /> 팀장
                  </label>
                </ActionForm>
                <ActionForm action={renameUnit} submit="이름 바꾸기">
                  <input type="hidden" name="unit_id" value={unit.id} />
                  <Input name="name" placeholder="새 이름" className="h-11 w-40 text-base" aria-label="새 이름" />
                  <Input
                    name="from"
                    type="date"
                    defaultValue={today}
                    className="h-11 w-44 text-base"
                    aria-label="적용일"
                  />
                </ActionForm>
                <ActionForm action={closeUnit} submit="종료·합치기">
                  <input type="hidden" name="unit_id" value={unit.id} />
                  <select
                    name="merged_into"
                    className="bg-background h-11 rounded-md border px-2 text-base"
                    aria-label="합칠 곳"
                  >
                    <option value="">합치지 않고 종료</option>
                    {active
                      .filter((u) => u.id !== unit.id)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {currentName(u, today)}(으)로 합치기
                        </option>
                      ))}
                  </select>
                  <Input
                    name="to"
                    type="date"
                    defaultValue={today}
                    className="h-11 w-44 text-base"
                    aria-label="종료일"
                  />
                </ActionForm>
              </div>
            </details>
          </section>
        )
      })}
      {closed.length > 0 && (
        <section className="text-muted-foreground text-base">
          종료된 곳: {closed.map((u) => `${currentName(u, u.active_to!)}(~${u.active_to})`).join(', ')}
        </section>
      )}
    </div>
  )
}
