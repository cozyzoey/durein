import { useEffect, useRef, useState, useTransition } from 'react'

import { toFormData } from '@/shared/lib/form-data'
import { notify } from '@/shared/lib/notify'
import { useFormAction } from '@/shared/lib/use-form-action'
import { cn } from '@/shared/lib/utils'
import { Switch } from '@/shared/ui/switch'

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

export const TABLE_HEAD = 'text-muted-foreground h-11 px-3 text-left text-base font-semibold whitespace-nowrap'

export function PeopleTable({ people, units }: { people: PersonRow[]; units: UnitChoice[] }) {
  return (
    <div className="overflow-x-auto border-y">
      <table className="w-full min-w-[900px] text-base">
        <thead className="bg-muted/50 border-b">
          <tr>
            <th className={cn(TABLE_HEAD, 'w-44')}>이름</th>
            <th className={cn(TABLE_HEAD, 'w-32')}>직분</th>
            <th className={cn(TABLE_HEAD, 'w-48')}>부서</th>
            <th className={cn(TABLE_HEAD, 'w-48')}>팀</th>
            <th className={cn(TABLE_HEAD, 'w-28')}>상태</th>
            <th className={cn(TABLE_HEAD, 'w-14')}>
              <span className="sr-only">삭제</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <PersonRowView key={person.id} person={person} units={units} />
          ))}
          {people.length === 0 && (
            <tr>
              <td colSpan={6} className="text-muted-foreground py-10 text-center">
                찾는 사람이 없어요.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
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
    <tr className={cn('hover:bg-muted/30 border-b align-top last:border-b-0', !active && 'text-muted-foreground')}>
      <td className="px-0.5 py-1">
        <InlineInput
          value={person.name}
          required
          maxLength={30}
          aria-label="이름"
          className="font-semibold"
          onSave={(name) => save({ name })}
        />
      </td>
      <td className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 직분`}
          value={person.title}
          options={TITLES.map((t) => ({ id: t, name: t }))}
          onSave={(title) => save({ title })}
        />
      </td>
      <td className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 부서`}
          value={person.departmentId}
          options={units.filter((u) => u.kind === 'department')}
          onSave={(unitId) => place('department', unitId)}
        />
      </td>
      <td className="px-0.5 py-1">
        <ChoiceSelect
          label={`${person.name} 팀`}
          value={person.teamId}
          options={units.filter(
            (u) => u.kind === 'team' && (!person.departmentId || !u.parentId || u.parentId === person.departmentId),
          )}
          onSave={(unitId) => place('team', unitId)}
        />
      </td>
      <td className="px-3 py-1">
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
      </td>
      <td className="px-1 py-1 text-right">
        <DeleteRowButton
          name={person.name}
          description="소속과 섬김 담당자 목록에서도 빠지고 되돌릴 수 없어요. 이미 채운 섬김표 칸의 이름은 남아요. 잠시 쉬는 분이면 상태를 쉼으로 바꿔 주세요."
          onDelete={() => remove(toFormData({ id: person.id }))}
        />
      </td>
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
