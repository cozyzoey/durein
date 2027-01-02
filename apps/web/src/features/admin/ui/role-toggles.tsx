import { Check, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { type Feature, FEATURES, isAdminRole } from '@/shared/config/features'
import type { SaveChange } from '@/shared/lib/use-row-saves'
import type { Viewer } from '@durein/platform/viewer'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'

import { type Member, memberLabel } from '../model/member'
import { roleChange } from '../model/role-change'
import { useTapBlock } from '../model/use-tap-block'
import { ConfirmButtons } from './confirm-buttons'

export function RoleToggles({
  member,
  granted,
  isSelf,
  disabled,
  onSave,
}: {
  member: Member
  granted: Viewer['moduleRoles']
  isSelf: boolean
  disabled: boolean
  onSave: SaveChange
}) {
  const [askedAt, setAskedAt] = useState<string | null>(null)
  const { blocking, block } = useTapBlock(disabled)
  const adminButton = useRef<HTMLButtonElement>(null)
  const cancelled = useRef(false)
  const label = memberLabel(member)
  const asking = askedAt === member.updated_at
  if (askedAt && !asking) setAskedAt(null)

  useEffect(() => {
    if (asking || !cancelled.current) return
    cancelled.current = false
    adminButton.current?.focus()
  }, [asking])

  function toggle(feature: Feature, role: string, on: boolean) {
    if (on && isAdminRole(feature, role)) {
      block()
      setAskedAt(member.updated_at)
    } else void onSave(roleChange(member, feature, role, on))
  }

  return (
    <div
      role="group"
      aria-label={`${label} 권한`}
      className={cn('grid gap-2 lg:grid-cols-2 lg:gap-x-10', blocking && 'pointer-events-none')}
    >
      {FEATURES.map((feature) => (
        <div key={feature.id} className="flex flex-wrap items-start gap-x-3">
          <span className="flex min-h-11 w-24 shrink-0 items-center text-base font-semibold break-keep">
            {feature.name}
          </span>
          <div className="flex min-w-0 flex-1 basis-48 flex-wrap gap-2">
            {feature.id === 'accounts' && asking ? (
              <ConfirmButtons
                label={`${label} 관리자로 추가 확인`}
                question="계정과 권한을 모두 바꿀 수 있게 돼요."
                action="관리자로 추가"
                disabled={disabled}
                onConfirm={() => {
                  block()
                  setAskedAt(null)
                  void onSave(roleChange(member, feature, 'admin', true))
                }}
                onCancel={() => {
                  cancelled.current = true
                  block()
                  setAskedAt(null)
                }}
              />
            ) : (
              Object.entries(feature.roles).map(([role, name]) => {
                const on = granted[feature.id]?.includes(role) ?? false
                if (isSelf && isAdminRole(feature, role)) {
                  return (
                    <p key={role} className="flex min-h-11 items-center text-base break-keep">
                      {name} · 내 관리자 권한은 뺄 수 없어요
                    </p>
                  )
                }
                return (
                  <Button
                    key={role}
                    ref={isAdminRole(feature, role) ? adminButton : undefined}
                    type="button"
                    variant="outline"
                    className={cn(
                      'h-11 rounded-full px-4 text-base',
                      on
                        ? 'bg-highlight text-highlight-foreground hover:bg-highlight hover:text-highlight-foreground border-transparent font-bold shadow-none'
                        : 'text-muted-foreground',
                    )}
                    aria-pressed={on}
                    aria-label={`${label} ${feature.name} ${name}`}
                    disabled={disabled}
                    onClick={() => toggle(feature, role, !on)}
                  >
                    {on ? <Check aria-hidden /> : <Plus aria-hidden />}
                    {name}
                  </Button>
                )
              })
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
