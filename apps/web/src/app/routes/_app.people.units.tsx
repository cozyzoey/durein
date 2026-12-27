import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@durein/platform/viewer.server'
import {
  addMember,
  createUnit,
  deleteUnit,
  removeMembership,
  renameUnit,
  setLeader,
  setUnitParent,
} from '@/features/people-manage/api/actions'
import { unitTree } from '@/features/people-manage/model/unit-tree'
import { DeleteRowButton } from '@/features/people-manage/ui/delete-row-button'
import { ChipListEditor } from '@/features/people-manage/ui/chip-list-editor'
import { InlineInput } from '@/features/people-manage/ui/inline-input'
import { seoulToday } from '@durein/platform/dates'
import { toFormData } from '@durein/platform/form-data'
import { pageHead } from '@durein/platform/head'
import { notify } from '@durein/platform/notify'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { cn } from '@durein/ui/lib/utils'
import { ActionForm } from '@durein/ui/action-form'
import { Badge } from '@durein/ui/badge'
import { Button } from '@durein/ui/button'
import { BodyCell, CornerCell, DataTable, HeadCell, NameCell, PAGE_TABLE } from '@durein/ui/data-table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@durein/ui/dialog'
import { Input } from '@durein/ui/input'
import { Switch } from '@durein/ui/switch'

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
      </ActionForm>
      <DataTable className={PAGE_TABLE} tableClassName="w-full table-fixed md:min-w-[900px] min-w-[784px]">
        <thead>
          <tr>
            <CornerCell className="text-muted-foreground w-32 md:w-52">이름</CornerCell>
            <HeadCell className="text-muted-foreground w-16 md:w-20">종류</HeadCell>
            <HeadCell className="text-muted-foreground w-36 md:w-44">상위 부서</HeadCell>
            <HeadCell className="text-muted-foreground">구성원</HeadCell>
            <HeadCell className="text-muted-foreground w-32">
              <span className="sr-only">관리</span>
            </HeadCell>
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
            />
          ))}
        </tbody>
      </DataTable>
    </div>
  )
}

function UnitRowView({
  unit,
  depth,
  departments,
  today,
  people,
}: {
  unit: UnitRow
  depth: number
  departments: { id: string; name: string }[]
  today: string
  people: PersonOption[]
}) {
  const rename = useFormAction(renameUnit)
  const move = useFormAction(setUnitParent)
  const remove = useFormAction(deleteUnit)
  const add = useFormAction(addMember)
  const end = useFormAction(removeMembership)
  const name = currentName(unit, today)
  const members = unit.unit_members.filter((m) => !m.valid_to || m.valid_to >= today)
  const taken = new Set(members.map((m) => m.person_id))

  async function saveName(next: string) {
    const result = await rename(toFormData({ unit_id: unit.id, name: next }))
    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
    return Boolean(result?.ok)
  }

  async function saveParent(parentId: string) {
    const result = await move(toFormData({ unit_id: unit.id, parent_id: parentId }))
    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
  }

  return (
    <tr className={cn('hover:bg-muted/30 align-top', depth === 0 && unit.kind === 'department' && 'bg-muted/20')}>
      <NameCell className={cn('px-0.5', depth > 0 && 'pl-3 md:pl-6')}>
        <InlineInput
          value={name}
          required
          maxLength={30}
          aria-label="팀·부서 이름"
          className="px-2.5 font-semibold text-ellipsis"
          onSave={saveName}
        />
      </NameCell>
      <BodyCell className="text-muted-foreground px-3 py-1">
        <span className="flex h-11 items-center">{KIND_LABELS[unit.kind]}</span>
      </BodyCell>
      <BodyCell className="px-2 py-1">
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
      </BodyCell>
      <BodyCell className="px-2 py-1">
        <ChipListEditor
          items={members.map((m) => ({
            id: m.id,
            removeLabel: `${m.people?.name ?? ''} 빼기`,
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
      </BodyCell>
      <BodyCell className="px-2 py-1 text-right">
        <div className="flex items-center justify-end">
          <LeaderDialog name={name} members={members} />
          <DeleteRowButton
            name={name}
            description={
              unit.kind === 'department'
                ? '구성원 기록도 함께 지워지고 되돌릴 수 없어요. 아래 팀은 상위 부서 없이 남아요.'
                : '구성원 기록도 함께 지워지고 되돌릴 수 없어요. 이미 채운 표 칸의 이름은 남아요.'
            }
            onDelete={() => remove(toFormData({ id: unit.id }))}
          />
        </div>
      </BodyCell>
    </tr>
  )
}

function LeaderDialog({ name, members }: { name: string; members: UnitRow['unit_members'] }) {
  const save = useFormAction(setLeader)
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground h-11 text-base" disabled={members.length === 0}>
          팀장
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-left sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{name} 팀장</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col">
          {members.map((m) => (
            <li key={m.id} className="border-b last:border-b-0">
              <label className="flex h-12 cursor-pointer items-center justify-between gap-3 text-base">
                {m.people?.name}
                <Switch
                  defaultChecked={m.is_leader}
                  aria-label={`${m.people?.name ?? ''} 팀장`}
                  onCheckedChange={async (checked) => {
                    const result = await save(toFormData({ id: m.id, leader: checked ? 'on' : 'off' }))
                    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
                  }}
                />
              </label>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
