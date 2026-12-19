import { useEffect, useRef, useState } from 'react'

import { toFormData } from '@/shared/lib/form-data'
import { notify } from '@/shared/lib/notify'
import { useFormAction } from '@/shared/lib/use-form-action'
import { cn } from '@/shared/lib/utils'
import { Switch } from '@/shared/ui/switch'

import { deletePerson, savePerson } from '../api/actions'
import { DeleteRowButton } from './delete-row-button'
import { InlineInput } from './inline-input'
import { type Membership, MembershipEditor, type UnitOption } from './membership-editor'

export type PersonRow = { id: string; name: string; title: string | null; active: boolean; memberships: Membership[] }

export const TABLE_HEAD = 'text-muted-foreground h-11 px-3 text-left text-base font-semibold whitespace-nowrap'

export function PeopleTable({ people, units }: { people: PersonRow[]; units: UnitOption[] }) {
  return (
    <div className="overflow-x-auto border-y">
      <table className="w-full min-w-[780px] text-base">
        <thead className="bg-muted/50 border-b">
          <tr>
            <th className={cn(TABLE_HEAD, 'w-48')}>이름</th>
            <th className={cn(TABLE_HEAD, 'w-36')}>직분</th>
            <th className={TABLE_HEAD}>소속</th>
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
              <td colSpan={5} className="text-muted-foreground py-10 text-center">
                찾는 사람이 없어요.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function PersonRowView({ person, units }: { person: PersonRow; units: UnitOption[] }) {
  const run = useFormAction(savePerson)
  const remove = useFormAction(deletePerson)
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
        <InlineInput
          value={person.title ?? ''}
          maxLength={20}
          placeholder="직분"
          aria-label={`${person.name} 직분`}
          onSave={(title) => save({ title })}
        />
      </td>
      <td className="px-2 py-1">
        <MembershipEditor personId={person.id} memberships={person.memberships} units={units} />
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
