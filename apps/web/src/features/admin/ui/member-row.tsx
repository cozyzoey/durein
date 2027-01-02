import { useHydrated } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import type { SaveChange, SaveState } from '@/shared/lib/use-row-saves'
import { RowStatus } from '@/shared/ui/row-status'
import { formatDay } from '@durein/platform/dates'
import { ROLE_LABELS } from '@durein/platform/viewer'
import type { PickerOption } from '@durein/ui/entity-picker'
import { cn } from '@durein/ui/lib/utils'

import type { Member } from '../model/member'
import type { MemberSection } from '../model/member-order'
import { MemberName } from './member-name'
import { MemberRole } from './member-role'
import { ModuleRoles } from './module-roles'

export function MemberRow({
  member,
  isSelf,
  section,
  seenAt,
  granted,
  people,
  state,
  onSave,
}: {
  member: Member
  isSelf: boolean
  section: MemberSection
  seenAt: string
  granted: string[]
  people: PickerOption[]
  state?: SaveState
  onSave: SaveChange
}) {
  const rejected = member.role === 'rejected'
  const saving = state?.step === 'saving'
  const disabled = !useHydrated() || saving
  const row = useRef<HTMLLIElement>(null)
  const last = useRef<{ target: HTMLElement; cell: string } | null>(null)

  useEffect(() => {
    if (saving || !last.current || document.activeElement !== document.body) return
    const { target, cell } = last.current
    const area = row.current?.querySelector<HTMLElement>(`[data-cell="${cell}"]`)
    const next = target.isConnected
      ? target
      : (area?.querySelector<HTMLElement>('[data-state=on]') ?? area?.querySelector<HTMLElement>('button'))
    next?.focus({ preventScroll: true })
  }, [saving])

  return (
    <li
      ref={row}
      className="grid grid-cols-[minmax(0,1fr)_8rem] gap-x-4 border-b py-2 lg:grid-cols-[16rem_minmax(0,1fr)_8rem_18rem] max-md:[&_:is(button,input)]:scroll-my-28"
      onFocusCapture={({ target }) => {
        const cell = target.closest<HTMLElement>('[data-cell]')?.dataset.cell
        if (cell) last.current = { target, cell }
      }}
    >
      <div data-cell="name" className="min-w-0 max-[20rem]:col-span-2">
        <MemberName member={member} people={people} disabled={disabled} onSave={onSave} />
        {member.display_name && !member.person_id && !rejected && (
          <p className="text-muted-foreground text-base break-keep">교인 명단과 연결되지 않았어요</p>
        )}
      </div>
      <div className="max-[20rem]:col-span-2 lg:order-1">
        <RowStatus state={state} />
      </div>
      <div className="text-muted-foreground col-span-2 flex flex-wrap items-center gap-x-3 pt-1 pb-2 text-base lg:col-span-1 lg:min-h-11 lg:flex-nowrap lg:justify-between lg:self-start lg:py-0">
        <span className="min-w-0 break-all">{member.email}</span>
        <span className="whitespace-nowrap">{formatDay(member.created_at)} 가입</span>
      </div>
      <div data-cell="role" className="col-span-2 lg:order-2 lg:col-span-1">
        {isSelf ? (
          <p className="flex min-h-11 items-center text-base font-semibold">{ROLE_LABELS[member.role]} · 내 계정</p>
        ) : (
          <MemberRole member={member} section={section} seenAt={seenAt} disabled={disabled} onSave={onSave} />
        )}
      </div>
      {(!rejected || section !== 'rejected') && (
        <div data-cell="modules" className={cn('col-span-full lg:order-3', rejected && 'invisible')}>
          <ModuleRoles member={member} granted={granted} disabled={disabled} onSave={onSave} />
        </div>
      )}
    </li>
  )
}
