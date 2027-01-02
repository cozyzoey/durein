import { startTransition, useEffect, useRef, useState } from 'react'

import type { Change, SaveChange } from '@/shared/lib/use-row-saves'
import { toFormData } from '@durein/platform/form-data'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@durein/ui/toggle-group'

import { setMemberRole } from '../api/actions'
import { type Member, memberLabel } from '../model/member'
import type { MemberSection } from '../model/member-order'
import { ROLE_UNCONFIRMED, TO_ROLE } from '../model/member-role'

const APPROVED_ROLES: AppRole[] = ['reader', 'editor', 'admin']
const DOUBLE_TAP_MS = 500
const CONFIRMS = {
  admin: { title: '관리자로 올리기 확인', action: '관리자로 올리기' },
  rejected: { title: '거절 확인', action: '거절하기' },
}

type Asked = { from: AppRole; at: string; to: keyof typeof CONFIRMS }

export function MemberRole({
  member,
  section,
  seenAt,
  disabled,
  onSave,
}: {
  member: Member
  section: MemberSection
  seenAt: string
  disabled: boolean
  onSave: SaveChange
}) {
  const [picked, setPicked] = useState<AppRole | null>(null)
  const [asked, setAsked] = useState<Asked | null>(null)
  const [blockingTaps, setBlockingTaps] = useState(false)
  const askButtons = useRef<Partial<Record<Asked['to'], HTMLButtonElement | null>>>({})
  const cancelled = useRef<Asked['to']>(undefined)
  const label = memberLabel(member)
  const asking = asked?.from === member.role && asked.at === member.updated_at ? asked.to : null
  const approved = APPROVED_ROLES.includes(member.role)
  if (asked && !asking) setAsked(null)

  useEffect(() => {
    if (asking || !cancelled.current) return
    askButtons.current[cancelled.current]?.focus()
    cancelled.current = undefined
  }, [asking])

  useEffect(() => {
    if (!blockingTaps || disabled) return
    const timer = setTimeout(() => setBlockingTaps(false), DOUBLE_TAP_MS)
    return () => clearTimeout(timer)
  }, [blockingTaps, disabled])

  function change(seen: AppRole, role: AppRole, done: string, lastSavedAt?: string): Change {
    return {
      key: 'role',
      cell: '권한',
      save: (undoing) =>
        setMemberRole({
          data: toFormData({
            id: member.id,
            role,
            seen,
            seen_at: undoing?.savedAt ?? lastSavedAt ?? member.updated_at,
            ...((undoing || lastSavedAt) && { undoing: '1' }),
          }),
        }),
      done: `${label} 계정을 ${done}`,
      unsure: ROLE_UNCONFIRMED,
    }
  }

  async function choose(role: AppRole, lastSavedAt?: string) {
    setBlockingTaps(true)
    setAsked(null)
    setPicked(role)
    await onSave({
      ...change(member.role, role, role === 'rejected' ? '거절했어요' : `${TO_ROLE[role]} 바꿨어요`, lastSavedAt),
      undo: change(role, member.role, `${TO_ROLE[member.role]} 되돌렸어요`),
    })
    startTransition(() => setPicked(null))
  }

  function ask(to: Asked['to']) {
    setBlockingTaps(true)
    setAsked({ from: member.role, at: member.updated_at, to })
  }

  function press(value: string) {
    if (!value || value === member.role) return
    if (value === 'admin') ask('admin')
    else void choose(value as AppRole)
  }

  function approveButton(role: AppRole, text: string) {
    return (
      <Button
        ref={(button) => {
          if (role === 'admin') askButtons.current.admin = button
        }}
        type="button"
        variant={role === 'reader' ? 'default' : 'outline'}
        className="h-11 px-2 text-base"
        aria-label={`${label} ${text}`}
        disabled={disabled}
        pending={disabled && picked === role}
        onClick={() => (role === 'admin' ? ask('admin') : void choose(role))}
      >
        {text}
      </Button>
    )
  }

  const rejectButton = (
    <Button
      ref={(button) => {
        askButtons.current.rejected = button
      }}
      type="button"
      variant="outline"
      className="h-11 px-2 text-base"
      aria-label={`${label} 거절`}
      disabled={disabled}
      pending={disabled && picked === 'rejected'}
      onClick={() => (approved ? ask('rejected') : void choose('rejected'))}
    >
      거절
    </Button>
  )

  const backToWaiting = section === 'waiting' && member.role !== 'pending' && (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full px-2 text-base"
      aria-label={`${label} 승인 대기로 되돌리기`}
      disabled={disabled}
      pending={disabled && picked === 'pending'}
      onClick={() => void choose('pending', seenAt)}
    >
      승인 대기로 되돌리기
    </Button>
  )

  function content() {
    if (asking) {
      return (
        <div key="asking" role="group" aria-label={`${label} ${CONFIRMS[asking].title}`} className="grid grid-cols-3">
          <Button
            type="button"
            className="col-span-2 mr-2 h-11 px-2 text-base"
            disabled={disabled}
            onClick={() => void choose(asking)}
          >
            {CONFIRMS[asking].action}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-2 text-base"
            autoFocus
            onClick={() => {
              cancelled.current = asking
              setBlockingTaps(true)
              setAsked(null)
            }}
          >
            취소
          </Button>
        </div>
      )
    }

    if (approved) {
      return (
        <div key="approved" className="flex flex-col gap-2">
          <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-4 max-[20rem]:grid-cols-1 max-[20rem]:gap-2">
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label={`${label} 권한`}
              className="grid w-full grid-cols-3"
              value={picked && picked !== 'rejected' ? picked : member.role}
              onValueChange={press}
              disabled={disabled}
            >
              {APPROVED_ROLES.map((role) => (
                <ToggleGroupItem
                  key={role}
                  ref={(item) => {
                    if (role === 'admin') askButtons.current.admin = item
                  }}
                  value={role}
                  className="data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground h-11 px-1 text-base data-[state=on]:font-bold max-[20rem]:px-0"
                >
                  {ROLE_LABELS[role]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {rejectButton}
          </div>
          {backToWaiting}
        </div>
      )
    }

    return (
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-4">
          {approveButton('reader', '승인')}
          {member.role === 'rejected' ? (
            <span
              tabIndex={-1}
              data-state="on"
              className="text-muted-foreground flex h-11 items-center justify-center text-base font-semibold"
            >
              {ROLE_LABELS.rejected}
            </span>
          ) : (
            rejectButton
          )}
        </div>
        {backToWaiting}
        {!backToWaiting && !(section === 'accounts' && member.role === 'rejected') && (
          <div className="grid grid-cols-2 gap-2 max-[20rem]:grid-cols-1">
            {approveButton('editor', '편집자로 승인')}
            {approveButton('admin', '관리자로 승인')}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        section === 'accounts' ? 'max-[20rem]:min-h-24' : 'min-h-24 max-[20rem]:min-h-37',
        blockingTaps && 'pointer-events-none',
      )}
    >
      {content()}
    </div>
  )
}
