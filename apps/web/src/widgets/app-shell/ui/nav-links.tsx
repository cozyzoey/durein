import { useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { activeHref } from '@/shared/config/nav'
import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'

export type ShellNavItem = {
  href: string
  label: string
  match: RegExp
  icon: ReactNode
}

export function useActiveHref(items: ShellNavItem[]) {
  const pathname = useLocation({ select: (location) => location.pathname })
  return activeHref(items, pathname)
}

export const RAIL_ITEM =
  'press text-muted-foreground hover:bg-accent hover:text-foreground flex min-h-15 w-19 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-center text-base leading-tight break-keep font-semibold transition-colors lg:min-h-12 lg:w-full lg:flex-row lg:justify-start lg:gap-3 lg:px-3.5 lg:text-left lg:text-[17px]'

export function NavLinks({ items }: { items: ShellNavItem[] }) {
  const active = useActiveHref(items)
  return items.map((item) => (
    <AppLink
      key={item.href}
      href={item.href}
      aria-current={item.href === active ? 'page' : undefined}
      className={cn(RAIL_ITEM, item.href === active && 'bg-highlight text-highlight-foreground')}
    >
      {item.icon}
      {item.label}
    </AppLink>
  ))
}
