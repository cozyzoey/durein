import { ChevronDown } from 'lucide-react'
import { startTransition, useEffect, useRef, useState } from 'react'

import { BASE_FEATURES, describeRoles } from '@/shared/config/features'
import type { Change, SaveChange } from '@/shared/lib/use-row-saves'
import { toFormData } from '@durein/platform/form-data'
import type { AppRole, Viewer } from '@durein/platform/viewer'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'

import { setMemberStatus } from '../api/actions'
import { type Member, memberLabel } from '../model/member'
import type { MemberSection } from '../model/member-order'
import {
  type MemberStatus as Status,
  STATUS_DONE,
  STATUS_UNCONFIRMED,
  STATUS_UNDONE,
  statusOf,
} from '../model/member-status'
import { useTapBlock } from '../model/use-tap-block'
import { ConfirmButtons } from './confirm-buttons'

const BUTTON = 'h-11 px-2 text-base'
const SIDE_BY_SIDE = 'grid grid-cols-[minmax(0,1fr)_5.5rem] gap-4 max-[20rem]:grid-cols-1 max-[20rem]:gap-2'

export function MemberStatus({
  member,
  section,
  seenAt,
  granted,
  disabled,
  rolesOpen,
  onToggleRoles,
  onSave,
}: {
  member: Member
  section: MemberSection
  seenAt: string
  granted: Viewer['moduleRoles']
  disabled: boolean
  rolesOpen?: boolean
  onToggleRoles?: () => void
  onSave: SaveChange
}) {
  const [picked, setPicked] = useState<Status | null>(null)
  const [askedAt, setAskedAt] = useState<string | null>(null)
  const { blocking, block } = useTapBlock(disabled)
  const rejectButton = useRef<HTMLButtonElement>(null)
  const cancelled = useRef(false)
  const label = memberLabel(member)
  const status = statusOf(member)
  const asking = askedAt === member.updated_at && status === 'approved'
  if (askedAt && !asking) setAskedAt(null)

  useEffect(() => {
    if (asking || !cancelled.current) return
    cancelled.current = false
    rejectButton.current?.focus()
  }, [asking])

  function change(seen: AppRole, role: AppRole, done: string, lastSavedAt?: string): Change {
    return {
      key: 'status',
      voids: 'role',
      cell: '계정',
      save: (undoing) =>
        setMemberStatus({
          data: toFormData({
            id: member.id,
            role,
            seen,
            seen_at: undoing?.savedAt ?? lastSavedAt ?? member.updated_at,
            ...((undoing || lastSavedAt) && { undoing: '1' }),
          }),
        }),
      done: `${label} 계정을 ${done}`,
      unsure: STATUS_UNCONFIRMED,
    }
  }

  async function choose(to: Status, lastSavedAt?: string) {
    const role = to === 'approved' ? 'reader' : to
    const emptied = to === 'pending' && status === 'approved' ? describeRoles(granted, BASE_FEATURES).join(', ') : ''
    block()
    setAskedAt(null)
    setPicked(to)
    await onSave({
      ...change(member.role, role, `${STATUS_DONE[to]}${emptied && `. 뺀 권한: ${emptied}`}`, lastSavedAt),
      undo: change(role, member.role, STATUS_UNDONE[status]),
    })
    startTransition(() => setPicked(null))
  }

  function button(to: Status, text: string, { back = false, className = '' } = {}) {
    return (
      <Button
        key={to}
        type="button"
        variant={to === 'approved' ? 'default' : 'outline'}
        className={cn(BUTTON, className)}
        aria-label={`${label} ${back ? '되돌리기' : text}`}
        disabled={disabled}
        pending={disabled && picked === to}
        onClick={() => void choose(to, back ? seenAt : undefined)}
      >
        {text}
      </Button>
    )
  }

  const rejectedMark = (
    <span
      tabIndex={-1}
      data-state="on"
      className="text-muted-foreground order-2 flex h-11 items-center justify-center text-base font-semibold max-[20rem]:order-none"
    >
      거절됨
    </span>
  )

  function content() {
    if (section === 'accounts' && status === 'approved') {
      return asking ? (
        <ConfirmButtons
          label={`${label} 거절 확인`}
          action="거절하기"
          disabled={disabled}
          onConfirm={() => void choose('rejected')}
          onCancel={() => {
            cancelled.current = true
            block()
            setAskedAt(null)
          }}
        />
      ) : (
        <Button
          ref={rejectButton}
          type="button"
          variant="outline"
          className="h-11 px-4 text-base"
          aria-label={`${label} 거절`}
          disabled={disabled}
          pending={disabled && picked === 'rejected'}
          onClick={() => {
            block()
            setAskedAt(member.updated_at)
          }}
        >
          거절
        </Button>
      )
    }
    if (status === 'approved') {
      return (
        <div key="approved" className={SIDE_BY_SIDE}>
          <Button
            type="button"
            variant="outline"
            className={cn(BUTTON, 'max-w-full')}
            aria-expanded={rolesOpen}
            aria-label={`${label} 권한 주기`}
            onClick={onToggleRoles}
          >
            승인함 · 권한 주기
            <ChevronDown className={cn('transition-transform', rolesOpen && 'rotate-180')} aria-hidden />
          </Button>
          {button(section === 'rejected' ? 'rejected' : 'pending', '되돌리기', { back: true })}
        </div>
      )
    }
    if (status === 'pending') {
      return (
        <div key="pending" className={SIDE_BY_SIDE}>
          {button('approved', '승인')}
          {button('rejected', '거절')}
        </div>
      )
    }
    return (
      <div key="rejected" className={SIDE_BY_SIDE}>
        {rejectedMark}
        {section === 'waiting' ? button('pending', '승인 대기로 되돌리기', { back: true }) : button('approved', '승인')}
      </div>
    )
  }

  return <div className={cn('max-[20rem]:min-h-24', blocking && 'pointer-events-none')}>{content()}</div>
}
