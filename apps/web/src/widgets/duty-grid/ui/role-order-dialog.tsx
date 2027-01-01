import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState } from 'react'

import type { DutyRole } from '@/entities/duty/model/types'
import { reorderRoles } from '@/features/duty-edit/api/mutations'
import { notify } from '@durein/platform/notify'
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'
import { Button } from '@durein/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@durein/ui/dialog'

import { canMove, moveInBlocks, type RoleBlock, type RoleMove, roleSorts } from '../lib/role-order'

export function RoleOrderDialog({
  roles,
  groups,
  onClose,
  onSaved,
}: {
  roles: DutyRole[]
  groups: RoleBlock[]
  onClose: () => void
  onSaved: () => void
}) {
  const [moved, setMoved] = useState<RoleBlock[] | null>(null)
  const returnFocus = useReturnFocus()
  const [busy, setBusy] = useState(false)
  const blocks = moved ?? groups

  async function move(step: RoleMove) {
    if (busy || !canMove(blocks, step)) return
    const next = moveInBlocks(blocks, step)
    setMoved(next)
    setBusy(true)
    try {
      await reorderRoles(roleSorts(roles, next))
    } catch {
      setMoved(null)
      void notify('error', '순서를 바꾸지 못했어요.')
    } finally {
      setBusy(false)
      onSaved()
    }
  }

  function arrows(name: string, step: Omit<RoleMove, 'delta'>) {
    return ([-1, 1] as const).map((delta) => (
      <Button
        key={delta}
        variant="ghost"
        size="icon"
        className="size-11 aria-disabled:opacity-30"
        aria-label={`${name} ${delta < 0 ? '위로' : '아래로'}`}
        aria-disabled={busy || !canMove(blocks, { ...step, delta })}
        onClick={(event) => {
          const button = event.currentTarget
          void move({ ...step, delta })
          requestAnimationFrame(() => button.focus({ preventScroll: true }))
        }}
      >
        {delta < 0 ? <ArrowUp /> : <ArrowDown />}
      </Button>
    ))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...returnFocus} className="flex max-h-[90dvh] flex-col gap-3 overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">역할 순서</DialogTitle>
          <DialogDescription className="text-base">화살표를 누르면 바로 저장돼요.</DialogDescription>
        </DialogHeader>
        {blocks.map((group, block) => (
          <section key={group.roles[0].group_name + group.roles.map((role) => role.id).sort()[0]}>
            <div className="flex items-center border-b">
              <h3 className="text-primary min-w-0 flex-1 text-base font-bold break-keep">{group.name || '기타'}</h3>
              {blocks.length > 1 && arrows(`${group.name || '기타'} 묶음`, { block })}
            </div>
            <ul>
              {group.roles.map((item, role) => (
                <li key={item.id} className="flex min-h-11 items-center border-b pl-3">
                  <span className="min-w-0 flex-1 text-base [overflow-wrap:anywhere] break-keep">{item.name}</span>
                  {group.roles.length > 1 && arrows(item.name, { block, role })}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </DialogContent>
    </Dialog>
  )
}
