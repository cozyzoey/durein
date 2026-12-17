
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
        'press flex min-h-17 w-19 flex-col items-center justify-center gap-1 rounded-2xl text-base font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:min-h-13 lg:w-full lg:flex-row lg:justify-start lg:gap-3 lg:px-3.5 lg:text-[17px]',
        isActive(item.match) && 'bg-highlight font-semibold text-primary',
      )}
    >
      {item.icon}
      {item.label}
    </AppLink>
  ))
}
