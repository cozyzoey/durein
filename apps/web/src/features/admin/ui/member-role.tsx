import { startTransition, useEffect, useRef, useState } from 'react'

import type { Change, SaveChange } from '@/shared/lib/use-row-saves'
import { toFormData } from '@durein/platform/form-data'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@durein/ui/toggle-group'

import { setMemberRole } from '../api/actions'
import { type Member, memberLabel } from '../model/member'
import { ROLE_UNCONFIRMED } from '../model/member-role'

const ROLES: AppRole[] = ['pending', 'editor', 'admin']
const DOUBLE_TAP_MS = 500

export function MemberRole({
  member,
  approving,
  disabled,
  onSave,
}: {
  member: Member
  approving: boolean
  disabled: boolean
  onSave: SaveChange
}) {
  const [picked, setPicked] = useState<AppRole | null>(null)
  const [askedRole, setAskedRole] = useState<AppRole | null>(null)
  const [blockingTaps, setBlockingTaps] = useState(false)
  const adminItem = useRef<HTMLButtonElement>(null)
  const cancelled = useRef(false)
  const label = memberLabel(member)
  const asking = askedRole === member.role
  if (askedRole && !asking) setAskedRole(null)

  useEffect(() => {
    if (asking || !cancelled.current) return
    cancelled.current = false
    adminItem.current?.focus()
  }, [asking])

  useEffect(() => {
    if (!blockingTaps || disabled) return
    const timer = setTimeout(() => setBlockingTaps(false), DOUBLE_TAP_MS)
    return () => clearTimeout(timer)
  }, [blockingTaps, disabled])

  function change(seen: AppRole, role: AppRole, done: string): Change {
    return {
      key: 'role',
      cell: '권한',
      save: (undoing) =>
        setMemberRole({
          data: toFormData({ id: member.id, role, seen, ...(undoing?.savedAt && { undoing: undoing.savedAt }) }),
        }),
      done: `${label} 계정을 ${ROLE_LABELS[role]}로 ${done}`,
      unsure: ROLE_UNCONFIRMED,
    }
  }

  async function choose(role: AppRole) {
    setAskedRole(null)
    setPicked(role)
    await onSave({ ...change(member.role, role, '바꿨어요'), undo: change(role, member.role, '되돌렸어요') })
    startTransition(() => setPicked(null))
  }

  function chooseByButton(role: AppRole) {
    setBlockingTaps(true)
    void choose(role)
  }

  function press(value: string) {
    if (!value || value === member.role) return
    if (value === 'admin') setAskedRole(member.role)
    else void choose(value as AppRole)
  }

  if (asking) {
    return (
      <div role="group" aria-label={`${label} 관리자로 올리기 확인`} className="grid grid-cols-3">
        <Button
          type="button"
          className="col-span-2 mr-2 h-11 text-base"
          disabled={disabled}
          onClick={() => chooseByButton('admin')}
        >
          관리자로 올리기
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 text-base"
          autoFocus
          onClick={() => {
            cancelled.current = true
            setAskedRole(null)
          }}
        >
          취소
        </Button>
      </div>
    )
  }

  if (approving) {
    return (
      <Button
        type="button"
        className="h-11 w-full text-base"
        aria-label={`${label} 편집자로 승인`}
        disabled={disabled}
        pending={disabled && picked !== null}
        onClick={() => chooseByButton('editor')}
      >
        편집자로 승인
      </Button>
    )
  }

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label={`${label} 권한`}
      className={cn(
        'grid w-full grid-cols-3 max-[20rem]:grid-cols-[4fr_3fr_3fr]',
        blockingTaps && 'pointer-events-none',
      )}
      value={picked ?? member.role}
      onValueChange={press}
      disabled={disabled}
    >
      {ROLES.map((role) => (
        <ToggleGroupItem
          key={role}
          ref={role === 'admin' ? adminItem : undefined}
          value={role}
          className="data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground h-11 px-1 text-base data-[state=on]:font-bold"
        >
          {ROLE_LABELS[role]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
