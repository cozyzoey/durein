import { useHydrated } from '@tanstack/react-router'
import { Check, CircleAlert, LoaderCircle } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { formatDay } from '@durein/platform/dates'
import { ROLE_LABELS } from '@durein/platform/viewer'
import type { PickerOption } from '@durein/ui/entity-picker'
import { cn } from '@durein/ui/lib/utils'

import type { Member } from '../model/member'
import type { SaveChange, SaveState } from '../model/use-member-saves'
import { MemberName } from './member-name'
import { MemberRole } from './member-role'
import { ModuleRoles } from './module-roles'

const STEPS = {
  saving: { text: '저장 중', icon: LoaderCircle },
  saved: { text: '저장됨', icon: Check },
  failed: { text: '저장 안 됨', icon: CircleAlert },
  unsure: { text: '확인 필요', icon: CircleAlert },
}

function RowStatus({ state }: { state?: SaveState }) {
  const step = state && STEPS[state.step]
  const bad = state?.step === 'failed' || state?.step === 'unsure'
  return (
    <div
      role="status"
      className={cn(
        'flex h-11 items-center justify-end gap-1 text-base whitespace-nowrap',
        bad ? 'text-destructive font-semibold' : 'text-muted-foreground',
      )}
    >
      {step && (
        <>
          <step.icon className={cn('size-4 shrink-0', state.step === 'saving' && 'animate-spin')} aria-hidden />
          {state.cell} {step.text}
        </>
      )}
    </div>
  )
}

export function MemberRow({
  member,
  isSelf,
  waiting,
  granted,
  people,
  state,
  onSave,
}: {
  member: Member
  isSelf: boolean
  waiting: boolean
  granted: string[]
  people: PickerOption[]
  state?: SaveState
  onSave: SaveChange
}) {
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
        {member.display_name && !member.person_id && (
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
          <MemberRole
            member={member}
            approving={waiting && member.role === 'pending'}
            disabled={disabled}
            onSave={onSave}
          />
        )}
      </div>
      <div data-cell="modules" className="col-span-full lg:order-3">
        <ModuleRoles member={member} granted={granted} disabled={disabled} onSave={onSave} />
      </div>
    </li>
  )
}
