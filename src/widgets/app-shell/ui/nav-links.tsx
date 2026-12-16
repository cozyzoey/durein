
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
  return items.map((item) => (
    <AppLink
      key={item.href}
      href={item.href}
      onClick={onNavigate}
      className={cn(
        'flex h-11 items-center gap-3 rounded-md px-3 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        isActive(item.match) && 'bg-accent font-semibold text-foreground',
      )}
    >
      {item.icon}
      {item.label}
    </AppLink>
  ))
}
