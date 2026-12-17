
import { AppLink } from '@/shared/ui/app-link'
import { useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export type ShellNavItem = {
  href: string
  label: string
  match: string
  icon: ReactNode
  primary?: boolean
}

export function useIsActive() {
  const pathname = useLocation({ select: (location) => location.pathname })
  return function isActive(match: string) {
    return pathname === match || pathname.startsWith(`${match}/`)
  }
}

export function NavLinks({ items, onNavigate }: { items: ShellNavItem[]; onNavigate?: () => void }) {
  const isActive = useIsActive()
  const activeMatch = items
    .map((item) => item.match)
    .filter(isActive)
    .sort((a, b) => b.length - a.length)[0]
  return items.map((item) => (
    <AppLink
      key={item.href}
      href={item.href}
      onClick={onNavigate}
      className={cn(
        'press flex h-11 items-center gap-3 rounded-xl px-3 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        item.match === activeMatch && 'bg-highlight font-semibold text-primary',
      )}
    >
      {item.icon}
      {item.label}
    </AppLink>
  ))
}
