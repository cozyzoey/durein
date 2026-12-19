import { toFormData } from '@/shared/lib/form-data'
import { useFormAction } from '@/shared/lib/use-form-action'
import { Badge } from '@/shared/ui/badge'
import type { PickerOption } from '@/shared/ui/entity-picker'

import { addMember, removeMembership } from '../api/actions'
import { ChipListEditor } from './chip-list-editor'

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
  const end = useFormAction(removeMembership)
  const taken = new Set(memberships.map((m) => m.unitName))

  return (
    <ChipListEditor
      items={memberships.map((m) => ({
        id: m.id,
        removeLabel: `${m.unitName}에서 빼기`,
        label: (
          <>
            <span className="text-muted-foreground">{KIND_LABELS[m.kind]}</span>
            {m.unitName}
            {m.isLeader && <Badge variant="outline">팀장</Badge>}
          </>
        ),
      }))}
      options={units.filter((u) => !taken.has(u.name))}
      empty="소속 없음"
      addLabel="소속 추가"
      pickerLabel="소속 팀·부서 찾기"
      placeholder="팀·부서 이름으로 찾기"
      onAdd={(unit) => add(toFormData({ unit_id: unit.id, person_id: personId }))}
      onRemove={(id) => end(toFormData({ id }))}
    />
  )
}
