import { X } from 'lucide-react'
import { useState, useTransition } from 'react'

import { useFormAction } from '@/shared/lib/use-form-action'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { EntityPicker, type PickerOption } from '@/shared/ui/entity-picker'

import { addMember, endMembership } from '../api/actions'

export type Membership = { id: string; unitName: string; kind: string; isLeader: boolean }
export type UnitOption = PickerOption & { id: string }

const KIND_LABELS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

export function MembershipEditor({
  personId,
  memberships,
  units,
}: {
  personId: string
  memberships: Membership[]
  units: UnitOption[]
}) {
  const add = useFormAction(addMember)
  const end = useFormAction(endMembership)
  const [pending, start] = useTransition()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  function submit(run: (data: FormData) => Promise<unknown>, entries: Record<string, string>) {
    const data = new FormData()
    for (const [key, value] of Object.entries(entries)) data.set(key, value)
    start(async () => {
      const result = (await run(data)) as { ok: boolean; message: string } | null | undefined
      setError(result && !result.ok ? result.message : '')
    })
  }

  const taken = new Set(memberships.map((m) => m.unitName))

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-wrap items-center gap-2">
        {memberships.map((m) => (
          <li key={m.id} className="flex items-center gap-1 rounded-full border py-0.5 pl-3 text-base">
            <span className="text-muted-foreground">{KIND_LABELS[m.kind] ?? ''}</span>
            {m.unitName}
            {m.isLeader && <Badge variant="outline">팀장</Badge>}
            <Button
              variant="ghost"
              size="icon"
              className="size-11 md:size-9"
              aria-label={`${m.unitName}에서 오늘부로 빼기`}
              disabled={pending}
              onClick={() => submit(end, { id: m.id })}
            >
              <X />
            </Button>
          </li>
        ))}
        {memberships.length === 0 && <li className="text-muted-foreground text-base">소속 없음</li>}
        {!adding && (
          <li>
            <Button variant="ghost" className="h-11 text-base" onClick={() => setAdding(true)}>
              소속 추가
            </Button>
          </li>
        )}
      </ul>
      {adding && (
        <div className="flex items-start gap-2">
          <EntityPicker
            options={units.filter((u) => !taken.has(u.name))}
            label="소속 팀·부서 찾기"
            placeholder="팀·부서 이름으로 찾기"
            disabled={pending}
            onPick={(unit) => {
              submit(add, { unit_id: unit.id, person_id: personId })
              setAdding(false)
            }}
          />
          <Button variant="ghost" className="h-11 text-base" onClick={() => setAdding(false)}>
            닫기
          </Button>
        </div>
      )}
      {error && <p className="text-destructive text-base">{error}</p>}
    </div>
  )
}
