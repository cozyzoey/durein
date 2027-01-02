import { useHydrated } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'

import { describeRoles } from '@/shared/config/features'
import type { SaveChange, SaveState } from '@/shared/lib/use-row-saves'
import { RowStatus } from '@/shared/ui/row-status'
import { formatDay } from '@durein/platform/dates'
import type { Viewer } from '@durein/platform/viewer'
import type { PickerOption } from '@durein/ui/entity-picker'
import { cn } from '@durein/ui/lib/utils'

import type { Member } from '../model/member'
import type { MemberSection } from '../model/member-order'
import { statusOf } from '../model/member-status'
import { MemberName } from './member-name'
import { MemberStatus } from './member-status'
import { RoleToggles } from './role-toggles'
import { useRowFocus } from './use-row-focus'

type RowProps = {
  member: Member
  seenAt: string
  granted: Viewer['moduleRoles']
  people: PickerOption[]
  state?: SaveState
  onSave: SaveChange
}

const KEEP_ABOVE_MENU = 'max-md:[&_:is(button,input)]:scroll-my-28'

function PersonLink({ member }: { member: Member }) {
  if (!member.display_name) return null
  return (
    <p className="text-muted-foreground text-base break-keep">
      {member.person_id ? '교인 명단과 연결되어 있어요' : '교인 명단과 연결되지 않았어요'}
    </p>
  )
}

export function JoinRow({
  section,
  member,
  seenAt,
  granted,
  people,
  state,
  onSave,
}: RowProps & { section: MemberSection }) {
  const saving = state?.step === 'saving'
  const disabled = !useHydrated() || saving
  const focus = useRowFocus(saving)
  const [open, setOpen] = useState(false)
  const status = statusOf(member)
  const roles = status === 'pending' ? [] : describeRoles(granted)

  return (
    <li
      {...focus}
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_8rem] gap-x-4 border-b py-2 lg:grid-cols-[16rem_minmax(0,1fr)_8rem_20rem]',
        KEEP_ABOVE_MENU,
      )}
    >
      <div data-cell="name" className="min-w-0 max-[20rem]:col-span-2">
        <MemberName member={member} people={people} disabled={disabled} onSave={onSave} />
        <PersonLink member={member} />
      </div>
      <div className="max-[20rem]:col-span-2 lg:order-1">
        <RowStatus state={state} />
      </div>
      <div className="text-muted-foreground col-span-2 pt-1 pb-2 text-base lg:col-span-1 lg:py-0">
        <div className="flex flex-wrap items-center gap-x-3 lg:min-h-11 lg:justify-between">
          <span className="min-w-0 break-all">{member.email}</span>
          <span className="whitespace-nowrap">{formatDay(member.created_at)} 가입</span>
        </div>
        {roles.length > 0 && (
          <p className="break-keep">
            {status === 'rejected' ? '승인하면 돌아올 권한' : '권한'}: {roles.join(', ')}
          </p>
        )}
      </div>
      <div data-cell="status" className="col-span-2 lg:order-2 lg:col-span-1">
        <MemberStatus
          member={member}
          section={section}
          seenAt={seenAt}
          hasRoles={roles.length > 0}
          disabled={disabled}
          rolesOpen={open}
          onToggleRoles={() => setOpen(!open)}
          onSave={onSave}
        />
      </div>
      {open && status === 'approved' && (
        <div data-cell="roles" className="bg-muted/40 col-span-full mt-2 rounded-xl p-3 lg:order-3">
          <RoleToggles member={member} granted={granted} isSelf={false} disabled={disabled} onSave={onSave} />
        </div>
      )}
    </li>
  )
}

export function AccountRow({
  member,
  isSelf,
  hint,
  seenAt,
  granted,
  people,
  state,
  onSave,
}: RowProps & { isSelf: boolean; hint?: string }) {
  const saving = state?.step === 'saving'
  const disabled = !useHydrated() || saving
  const focus = useRowFocus(saving)
  const [open, setOpen] = useState(false)
  const panel = useId()
  const status = statusOf(member)
  const roles = describeRoles(granted).join(', ')
  const summary = { approved: roles || '보기만', pending: '승인 대기', rejected: '거절됨' }[status]

  return (
    <li {...focus} className={cn('border-b', KEEP_ABOVE_MENU)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        className="press flex min-h-16 w-full items-center gap-3 py-2 text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-6">
          <span className="text-lg font-semibold [overflow-wrap:anywhere] lg:w-72 lg:shrink-0">
            {member.display_name || member.email}
            {isSelf && <span className="text-muted-foreground text-base font-normal"> 나</span>}
            {hint && <span className="text-muted-foreground block text-base font-normal">{hint}</span>}
          </span>
          <span className="text-muted-foreground text-base break-keep">{summary}</span>
        </span>
        <ChevronDown
          className={cn('text-muted-foreground size-5 shrink-0 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && (
        <div id={panel} className="flex flex-col gap-4 pb-5">
          <div data-cell="roles">
            <RoleToggles
              member={member}
              granted={granted}
              isSelf={isSelf}
              disabled={disabled || status !== 'approved'}
              onSave={onSave}
            />
          </div>
          <div className="bg-muted/40 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 rounded-xl p-3">
            <div data-cell="name" className="min-w-0">
              <MemberName member={member} people={people} disabled={disabled} onSave={onSave} />
              <PersonLink member={member} />
            </div>
            <RowStatus state={state} />
            <p className="text-muted-foreground col-span-2 pt-1 pb-3 text-base break-all">
              {member.email} · {formatDay(member.created_at)} 가입
            </p>
            {!isSelf && (
              <div data-cell="status" className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <MemberStatus
                  member={member}
                  section="accounts"
                  seenAt={seenAt}
                  hasRoles={roles.length > 0}
                  disabled={disabled}
                  onSave={onSave}
                />
                <p className="text-muted-foreground text-base break-keep">
                  {status === 'rejected'
                    ? '다시 승인하면 위의 권한이 돌아와요.'
                    : '교인이 아니면 거절해 주세요. 권한이 모두 멈춰요.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
