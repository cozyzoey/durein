import { useEffect, useRef, useState, useTransition } from 'react'

import { toFormData } from '@durein/platform/form-data'
import { notify } from '@durein/platform/notify'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { cn } from '@durein/ui/lib/utils'
import { BodyCell, CornerCell, DataTable, HeadCell, NameCell, PAGE_TABLE } from '@durein/ui/data-table'
import { Switch } from '@durein/ui/switch'

import { deletePerson, savePerson, setPersonUnit } from '../api/actions'
import { TITLES } from '../model/titles'
import { DeleteRowButton } from './delete-row-button'
import { InlineInput } from './inline-input'

export type PersonRow = {
  id: string
  name: string
  title: string | null
  active: boolean
  departmentId: string | null
  teamId: string | null
}

export type UnitChoice = { id: string; kind: 'team' | 'department'; parentId: string | null; name: string }

export function PeopleTable({ people, units }: { people: PersonRow[]; units: UnitChoice[] }) {
  return (
    <DataTable className={PAGE_TABLE} tableClassName="w-full table-fixed md:min-w-[900px] min-w-[664px]">
      <thead>
        <tr>
          <CornerCell className="text-muted-foreground w-24 md:w-44">이름</CornerCell>
          <HeadCell className="text-muted-foreground w-28 md:w-32">직분</HeadCell>
          <HeadCell className="text-muted-foreground w-36 md:w-48">부서</HeadCell>
          <HeadCell className="text-muted-foreground w-36 md:w-48">팀</HeadCell>
          <HeadCell className="text-muted-foreground w-28">상태</HeadCell>
          <HeadCell className="text-muted-foreground w-14">
            <span className="sr-only">삭제</span>
          </HeadCell>
        </tr>
      </thead>
      <tbody>
        {people.map((person) => (
          <PersonRowView key={person.id} person={person} units={units} />
        ))}
        {people.length === 0 && (
          <tr>
            <BodyCell colSpan={6} className="text-muted-foreground px-4 py-10 md:text-center">
              찾는 사람이 없어요.
            </BodyCell>
          </tr>
        )}
      </tbody>
    </DataTable>
  )
}

function PersonRowView({ person, units }: { person: PersonRow; units: UnitChoice[] }) {
  const run = useFormAction(savePerson)
  const remove = useFormAction(deletePerson)
  const move = useFormAction(setPersonUnit)
  const [active, setActive] = useState(person.active)
  const latest = useRef(person)
  const [source, setSource] = useState(person)
  if (source !== person) {
    setSource(person)
    setActive(person.active)
  }
  useEffect(() => {
    latest.current = person
  }, [person])

  async function save(patch: Partial<Pick<PersonRow, 'name' | 'title' | 'active'>>) {
    const before = latest.current
    const next = { ...before, ...patch }
    latest.current = next
    const result = await run(
      toFormData({ id: next.id, name: next.name, title: next.title ?? '', active: next.active ? 'on' : 'off' }),
    )
    if (result?.ok) return true
    latest.current = before
    void notify('error', result?.message ?? '저장하지 못했어요.')
    return false
  }

  async function place(kind: 'team' | 'department', unitId: string) {
    const result = await move(toFormData({ person_id: person.id, kind, unit_id: unitId }))
    if (!result?.ok) void notify('error', result?.message ?? '바꾸지 못했어요.')
    return Boolean(result?.ok)
  }

  return (
    <tr className={cn('hover:bg-muted/30 align-top', !active && 'text-muted-foreground')}>
      <NameCell className="px-0.5">
        <InlineInput
          value={person.name}
          required
          maxLength={30}
          aria-label="이름"
          className="px-2.5 font-semibold text-ellipsis"
          onSave={(name) => save({ name })}
        />
      </NameCell>
      <BodyCell className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 직분`}
          value={person.title}
          options={TITLES.map((t) => ({ id: t, name: t }))}
          onSave={(title) => save({ title })}
        />
      </BodyCell>
      <BodyCell className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 부서`}
          value={person.departmentId}
          options={units.filter((u) => u.kind === 'department')}
          onSave={(unitId) => place('department', unitId)}
        />
      </BodyCell>
      <BodyCell className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 팀`}
          value={person.teamId}
          options={units.filter(
            (u) => u.kind === 'team' && (!person.departmentId || !u.parentId || u.parentId === person.departmentId),
          )}
          onSave={(unitId) => place('team', unitId)}
        />
      </BodyCell>
      <BodyCell className="px-3 py-1">
        <label className="flex h-11 cursor-pointer items-center gap-2">
          <Switch
            checked={active}
            aria-label={`${person.name} 활동`}
            onCheckedChange={async (checked) => {
              setActive(checked)
              if (!(await save({ active: checked }))) setActive(!checked)
            }}
          />
          {active ? '활동' : '쉼'}
        </label>
      </BodyCell>
      <BodyCell className="px-1 py-1 text-right">
        <DeleteRowButton
          name={person.name}
          description="소속과 섬김 담당자 목록에서도 빠지고 되돌릴 수 없어요. 이미 채운 섬김표 칸의 이름은 남아요. 잠시 쉬는 분이면 상태를 쉼으로 바꿔 주세요."
          onDelete={() => remove(toFormData({ id: person.id }))}
        />
      </BodyCell>
    </tr>
  )
}

function ChoiceSelect({
  label,
  value,
  options,
  onSave,
}: {
  label: string
  value: string | null
  options: { id: string; name: string }[]
  onSave: (value: string) => Promise<boolean>
}) {
  const [pending, start] = useTransition()
  const [draft, setDraft] = useState(value ?? '')
  const [source, setSource] = useState(value)
  if (source !== value) {
    setSource(value)
    setDraft(value ?? '')
  }
  return (
    <select
      value={draft}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value
        setDraft(next)
        start(async () => {
          if (!(await onSave(next))) setDraft(value ?? '')
        })
      }}
      aria-label={label}
      className="hover:border-input focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full rounded-md border border-transparent bg-transparent px-2.5 text-base outline-none focus-visible:ring-[3px] disabled:opacity-60"
    >
      <option value="">없음</option>
      {draft && !options.some((o) => o.id === draft) && <option value={draft}>(목록에 없음)</option>}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  )
}
