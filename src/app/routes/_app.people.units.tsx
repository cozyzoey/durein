import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import {
  addMember,
  closeUnit,
  createUnit,
  deleteUnit,
  endMembership,
  renameUnit,
  setUnitParent,
} from '@/features/people-manage/api/actions'
import { unitTree } from '@/features/people-manage/model/unit-tree'
import { DeleteRowButton } from '@/features/people-manage/ui/delete-row-button'
import { ChipListEditor } from '@/features/people-manage/ui/chip-list-editor'
import { InlineInput } from '@/features/people-manage/ui/inline-input'
import { TABLE_HEAD } from '@/features/people-manage/ui/people-table'
import { seoulToday } from '@/shared/lib/dates'
import { toFormData } from '@/shared/lib/form-data'
import { pageHead } from '@/shared/lib/head'
import { notify } from '@/shared/lib/notify'
import { useFormAction } from '@/shared/lib/use-form-action'
import { cn } from '@/shared/lib/utils'
import { ActionForm } from '@/shared/ui/action-form'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'

const KIND_LABELS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

type PersonOption = { key: string; id: string; name: string }

type UnitRow = {
  id: string
  kind: string
  active_from: string | null
  active_to: string | null
  merged_into: string | null
  parent_id: string | null
  unit_names: { name: string; valid_from: string }[]
  unit_members: {
    id: string
    person_id: string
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
  const [{ data }, { data: people }] = await Promise.all([
    supabase
      .from('units')
      .select(
        'id, kind, active_from, active_to, merged_into, parent_id, unit_names(name, valid_from), unit_members(id, person_id, valid_from, valid_to, is_leader, people(name))',
      )
      .order('kind')
      .order('sort'),
    supabase.from('people').select('id, name').eq('active', true).order('name'),
  ])
  return {
    today: seoulToday(),
    units: (data ?? []) as unknown as UnitRow[],
    people: ((people ?? []) as { id: string; name: string }[]).map((p) => ({ key: p.id, id: p.id, name: p.name })),
  }
})

export const Route = createFileRoute('/_app/people/units')({
  loader: () => loadUnits(),
  head: () => pageHead('팀·부서'),
  component: UnitsPage,
})

function UnitsPage() {
  const { today, units, people } = Route.useLoaderData()
  const active = units.filter((u) => !u.active_to || u.active_to >= today)
  const closed = units.filter((u) => u.active_to && u.active_to < today)
  const departments = active
    .filter((u) => u.kind === 'department')
    .map((u) => ({ id: u.id, name: currentName(u, today) }))

  return (
    <div className="flex flex-col gap-4">
      <ActionForm action={createUnit} submit="만들기" className="items-center justify-end">
        <Input
          name="name"
          placeholder="새 팀·부서 이름"
          className="h-11 w-44 text-base md:text-base"
          required
          aria-label="새 팀·부서 이름"
        />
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
        <select name="parent_id" className="bg-background h-11 rounded-md border px-2 text-base" aria-label="상위 부서">
          <option value="">상위 부서 없음</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} 아래
            </option>
          ))}
        </select>
        <Input
          name="from"
          type="date"
          defaultValue={today}
          className="h-11 w-44 text-base md:text-base"
          aria-label="시작일"
        />
      </ActionForm>
      <div className="overflow-x-auto border-y">
        <table className="w-full min-w-[900px] text-base">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className={cn(TABLE_HEAD, 'w-52')}>이름</th>
              <th className={cn(TABLE_HEAD, 'w-20')}>종류</th>
              <th className={cn(TABLE_HEAD, 'w-44')}>상위 부서</th>
              <th className={TABLE_HEAD}>구성원</th>
              <th className={cn(TABLE_HEAD, 'w-32')}>
                <span className="sr-only">관리</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {unitTree(active).map(({ unit, depth }) => (
              <UnitRowView
                key={unit.id}
                unit={unit}
                depth={depth}
                departments={departments}
                today={today}
                people={people}
                others={active.filter((u) => u.id !== unit.id).map((u) => ({ id: u.id, name: currentName(u, today) }))}
              />
            ))}
          </tbody>
        </table>
      </div>
      {closed.length > 0 && (
        <p className="text-muted-foreground text-base">
          종료된 곳: {closed.map((u) => `${currentName(u, u.active_to!)}(~${u.active_to})`).join(', ')}
        </p>
      )}
    </div>
  )
}

function UnitRowView({
  unit,
  depth,
  departments,
  today,
  people,
  others,
}: {
  unit: UnitRow
  depth: number
  departments: { id: string; name: string }[]
  today: string
  people: PersonOption[]
  others: { id: string; name: string }[]
}) {
  const rename = useFormAction(renameUnit)
  const move = useFormAction(setUnitParent)
  const remove = useFormAction(deleteUnit)
  const add = useFormAction(addMember)
  const end = useFormAction(endMembership)
  const name = currentName(unit, today)
  const members = unit.unit_members.filter((m) => !m.valid_to || m.valid_to >= today)
  const previous = [...unit.unit_names]
    .sort((a, b) => a.valid_from.localeCompare(b.valid_from))
    .slice(0, -1)
    .map((h) => h.name)
  const taken = new Set(members.map((m) => m.person_id))

  async function saveName(next: string) {
    const result = await rename(toFormData({ unit_id: unit.id, name: next, from: today }))
    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
    return Boolean(result?.ok)
  }

  async function saveParent(parentId: string) {
    const result = await move(toFormData({ unit_id: unit.id, parent_id: parentId }))
    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
  }

  return (
    <tr
      className={cn(
        'hover:bg-muted/30 border-b align-top last:border-b-0',
        depth === 0 && unit.kind === 'department' && 'bg-muted/20',
      )}
    >
      <td className={cn('px-0.5 py-1', depth > 0 && 'pl-6')}>
        <InlineInput
          value={name}
          required
          maxLength={30}
          aria-label="팀·부서 이름"
          className="font-semibold"
          onSave={saveName}
        />
        {previous.length > 0 && (
          <p className="text-muted-foreground px-3 pb-1 text-base">이전: {previous.join(', ')}</p>
        )}
      </td>
      <td className="text-muted-foreground px-3 py-1">
        <span className="flex h-11 items-center">{KIND_LABELS[unit.kind]}</span>
      </td>
      <td className="px-2 py-1">
        {unit.kind === 'team' ? (
          <select
            value={unit.parent_id ?? ''}
            onChange={(e) => void saveParent(e.target.value)}
            className="hover:border-input h-11 w-full rounded-md border border-transparent bg-transparent px-2 text-base"
            aria-label={`${name} 상위 부서`}
          >
            <option value="">없음</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-muted-foreground flex h-11 items-center px-2">-</span>
        )}
      </td>
      <td className="px-2 py-1">
        <ChipListEditor
          items={members.map((m) => ({
            id: m.id,
            removeLabel: `${m.people?.name ?? ''} 오늘부로 빼기`,
            label: (
              <>
                {m.people?.name}
                {m.is_leader && <Badge variant="outline">팀장</Badge>}
              </>
            ),
          }))}
          options={people.filter((p) => !taken.has(p.id))}
          empty="구성원이 없어요"
          addLabel="구성원 추가"
          pickerLabel={`${name}에 넣을 사람 찾기`}
          placeholder="이름으로 찾기"
          onAdd={(person) => add(toFormData({ unit_id: unit.id, person_id: person.id }))}
          onRemove={(id) => end(toFormData({ id }))}
        />
      </td>
      <td className="px-2 py-1 text-right">
        <div className="flex items-center justify-end">
          <UnitManageDialog unitId={unit.id} name={name} today={today} others={others} />
          <DeleteRowButton
            name={name}
            description={
              unit.kind === 'department'
                ? '구성원 기록과 이름 이력도 함께 지워지고 되돌릴 수 없어요. 아래 팀은 상위 부서 없이 남아요. 운영을 멈춘 곳이면 관리에서 종료해 주세요.'
                : '구성원 기록과 이름 이력도 함께 지워지고 되돌릴 수 없어요. 이미 채운 섬김표, 봉사표 칸의 이름은 남아요. 운영을 멈춘 곳이면 관리에서 종료해 주세요.'
            }
            onDelete={() => remove(toFormData({ id: unit.id }))}
          />
        </div>
      </td>
    </tr>
  )
}

function UnitManageDialog({
  unitId,
  name,
  today,
  others,
}: {
  unitId: string
  name: string
  today: string
  others: { id: string; name: string }[]
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground h-11 text-base">
          관리
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">{name} 관리</DialogTitle>
        </DialogHeader>
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">날짜를 정해 구성원 추가</h3>
          <ActionForm action={addMember} submit="추가">
            <input type="hidden" name="unit_id" value={unitId} />
            <Input name="person" placeholder="이름" className="h-11 w-32 text-base md:text-base" aria-label="이름" />
            <Input
              name="from"
              type="date"
              defaultValue={today}
              className="h-11 w-44 text-base md:text-base"
              aria-label="시작일"
            />
            <label className="flex h-11 items-center gap-2">
              <input type="checkbox" name="leader" className="size-5" /> 팀장
            </label>
          </ActionForm>
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">날짜를 정해 이름 바꾸기</h3>
          <ActionForm action={renameUnit} submit="바꾸기">
            <input type="hidden" name="unit_id" value={unitId} />
            <Input
              name="name"
              placeholder="새 이름"
              className="h-11 w-40 text-base md:text-base"
              aria-label="새 이름"
            />
            <Input
              name="from"
              type="date"
              defaultValue={today}
              className="h-11 w-44 text-base md:text-base"
              aria-label="적용일"
            />
          </ActionForm>
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">종료하거나 합치기</h3>
          <ActionForm action={closeUnit} submit="적용">
            <input type="hidden" name="unit_id" value={unitId} />
            <select
              name="merged_into"
              className="bg-background h-11 rounded-md border px-2 text-base"
              aria-label="합칠 곳"
            >
              <option value="">합치지 않고 종료</option>
              {others.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}(으)로 합치기
                </option>
              ))}
            </select>
            <Input
              name="to"
              type="date"
              defaultValue={today}
              className="h-11 w-44 text-base md:text-base"
              aria-label="종료일"
            />
          </ActionForm>
        </section>
      </DialogContent>
    </Dialog>
  )
}
