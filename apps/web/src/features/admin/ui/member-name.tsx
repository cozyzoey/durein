import { useState, useTransition } from 'react'

import { refreshViewer } from '@durein/platform/use-viewer'
import { toFormData } from '@durein/platform/form-data'
import { notify } from '@durein/platform/notify'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import { EntityPicker, type PickerOption } from '@durein/ui/entity-picker'

import { setMemberPerson } from '../api/actions'

export function MemberName({
  id,
  email,
  name,
  linked,
  people,
}: {
  id: string
  email: string
  name: string
  linked: boolean
  people: PickerOption[]
}) {
  const save = useFormAction(setMemberPerson)
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const action = open ? '닫기' : name ? '이름 바꾸기' : '이름 정하기'

  function pick(person: PickerOption) {
    start(async () => {
      const result = await save(toFormData({ id, person_id: person.key }))
      void notify(result.ok ? 'success' : 'error', result.message)
      if (!result.ok) return
      setOpen(false)
      await refreshViewer()
    })
  }

  return (
    <div className={cn('flex flex-col gap-2', open && 'pb-2')}>
      <div className="flex items-center gap-1">
        <span className="text-lg font-semibold">{name || '이름 미정'}</span>
        <Button
          type="button"
          variant="ghost"
          className="text-muted-foreground h-11 text-base"
          aria-expanded={open}
          aria-label={`${email} ${action}`}
          onClick={() => setOpen(!open)}
        >
          {action}
        </Button>
      </div>
      {name && !linked && <p className="text-muted-foreground text-base">교인 명단과 연결되지 않았어요</p>}
      {open && (
        <EntityPicker
          options={people}
          label={`${email} 이름 찾기`}
          placeholder="명단에서 이름 찾기"
          disabled={pending}
          onPick={pick}
        />
      )}
    </div>
  )
}
