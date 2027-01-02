import { useState, useTransition } from 'react'

import { useViewer } from '@durein/platform/use-viewer'
import { canEdit } from '@durein/platform/viewer'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'
import { EntityPicker, type PickerOption } from '@durein/ui/entity-picker'

import { addCandidate } from '../api/actions'

export type CandidateOption = PickerOption & { kind: 'person' | 'unit'; id: string }

export function CandidatePicker({ roleId, options }: { roleId: string; options: CandidateOption[] }) {
  const { viewer } = useViewer()
  const run = useFormAction(addCandidate)
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  function submit(kind: 'person' | 'unit' | 'label', value: string, name: string) {
    const data = new FormData()
    data.set('role_id', roleId)
    data.set('kind', kind)
    data.set('value', value)
    data.set('name', name)
    start(async () => setResult(await run(data)))
  }

  return (
    <div className="flex flex-col gap-1">
      <EntityPicker
        options={options}
        label="추가할 담당자"
        placeholder="사람이나 팀·부서 이름으로 찾기"
        disabled={pending}
        onPick={(option) => submit(option.kind, option.id, option.name)}
        onPickText={(text) => submit('label', text, text)}
        emptyHint={
          canEdit(viewer, 'people') && (
            <AppLink href="/people" className="underline underline-offset-4">
              사람·팀에서 먼저 등록
            </AppLink>
          )
        }
      />
      {result?.message && (
        <p className={cn('text-base', result.ok ? 'text-muted-foreground' : 'text-destructive')}>{result.message}</p>
      )}
    </div>
  )
}
