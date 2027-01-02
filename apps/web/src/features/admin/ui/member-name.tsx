import { Pencil, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { SaveChange } from '@/shared/lib/use-row-saves'
import { toFormData } from '@durein/platform/form-data'
import { Button } from '@durein/ui/button'
import { EntityPicker, type PickerOption } from '@durein/ui/entity-picker'
import { cn } from '@durein/ui/lib/utils'

import { setMemberPerson } from '../api/actions'
import type { Member } from '../model/member'

const NAME =
  '-ml-2 h-auto min-h-11 max-w-full justify-start px-2 py-1 text-left text-lg font-semibold break-words whitespace-normal has-[>svg]:px-2'

export function MemberName({
  member: { id, email, display_name: name, role },
  people,
  disabled,
  onSave,
}: {
  member: Member
  people: PickerOption[]
  disabled: boolean
  onSave: SaveChange
}) {
  const [open, setOpen] = useState(false)
  const nameButton = useRef<HTMLButtonElement>(null)
  const closed = useRef(false)

  useEffect(() => {
    if (open || !closed.current) return
    closed.current = false
    nameButton.current?.focus()
  }, [open])

  function close() {
    closed.current = true
    setOpen(false)
  }

  async function pick(person: PickerOption) {
    const ok = await onSave({
      key: 'name',
      voids: ['status', 'role'],
      cell: '이름',
      save: () => setMemberPerson({ data: toFormData({ id, person_id: person.key }) }),
      done: `${email} 계정의 이름을 저장했어요: ${person.name}`,
      unsure: '이름이 저장됐는지 확인하지 못했어요. 새로고침해 이름을 확인해 주세요.',
    })
    if (ok && open) close()
    return ok
  }

  if (role === 'rejected') {
    return (
      <Button asChild variant="ghost" className={cn(NAME, 'pointer-events-none')}>
        <p>
          <span className="min-w-0">{name || '이름 없음'}</span>
          <Pencil className="invisible" aria-hidden />
        </p>
      </Button>
    )
  }

  if (name && !open) {
    return (
      <Button
        ref={nameButton}
        type="button"
        variant="ghost"
        className={NAME}
        aria-label={`${name} 이름 바꾸기`}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0">{name}</span>
        <Pencil className="text-muted-foreground" aria-hidden />
      </Button>
    )
  }

  return (
    <div
      className="flex gap-1"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') close()
      }}
    >
      <EntityPicker
        options={people}
        label={`${email} 이름 찾기`}
        placeholder="명단에서 이름 찾기"
        disabled={disabled}
        autoFocus={open}
        onPick={pick}
      />
      {open && (
        <Button
          type="button"
          variant="ghost"
          className="size-11 shrink-0"
          aria-label="이름 바꾸기 취소"
          disabled={disabled}
          onClick={close}
        >
          <X className="size-5" aria-hidden />
        </Button>
      )}
    </div>
  )
}
