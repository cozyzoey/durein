import { X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'

import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'

type Chip = { id: string; label: string; hint?: string; removeLabel?: string }

export function ChipList({
  label,
  items,
  empty,
  onRemove,
  children,
}: {
  label: string
  items: Chip[]
  empty?: string
  onRemove: (id: string) => Promise<unknown>
  children?: ReactNode
}) {
  const [removing, setRemoving] = useState<string[]>([])
  const list = useRef<HTMLUListElement>(null)

  async function remove(id: string) {
    setRemoving((all) => [...all, id])
    await onRemove(id)
    setRemoving((all) => all.filter((other) => other !== id))
    if (document.activeElement !== document.body) return
    const buttons = list.current?.querySelectorAll<HTMLElement>('button:not(:disabled)')
    buttons?.item(buttons.length - 1)?.focus({ preventScroll: true })
  }

  return (
    <ul ref={list} aria-label={label} className="flex min-w-0 flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <li
          key={item.id}
          className={cn(
            'bg-secondary flex min-h-11 max-w-full items-center rounded-xl pl-3 text-base',
            !item.removeLabel && 'pr-3',
          )}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {item.label}
            {item.hint && <span className="text-muted-foreground"> {item.hint}</span>}
          </span>
          {item.removeLabel && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground size-11 shrink-0 rounded-xl text-base"
              aria-label={item.removeLabel}
              disabled={removing.includes(item.id)}
              onClick={() => void remove(item.id)}
            >
              <X aria-hidden />
            </Button>
          )}
        </li>
      ))}
      {items.length === 0 && empty && <li className="text-muted-foreground text-base">{empty}</li>}
      {children && <li>{children}</li>}
    </ul>
  )
}
