import { Plus } from 'lucide-react'
import { Fragment } from 'react'

import { Button } from '@durein/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@durein/ui/dropdown-menu'

export type MenuGroup = { title: string; items: { id: string; name: string; hint?: string }[] }

export function AddMenu({
  text,
  label,
  groups,
  onPick,
}: {
  text: string
  label: string
  groups: MenuGroup[]
  onPick: (id: string) => void
}) {
  const filled = groups.filter((group) => group.items.length > 0)
  if (filled.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="h-11 rounded-xl px-3 text-base" aria-label={label}>
          <Plus aria-hidden />
          {text}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        collisionPadding={16}
        className="max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] min-w-44"
      >
        {filled.map((group) => (
          <Fragment key={group.title}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-muted-foreground px-3 text-base font-semibold">
                {group.title}
              </DropdownMenuLabel>
              {group.items.map((item) => (
                <DropdownMenuItem key={item.id} className="min-h-11 px-3 text-base" onSelect={() => onPick(item.id)}>
                  {item.name}
                  {item.hint && <span className="text-muted-foreground">{item.hint}</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
