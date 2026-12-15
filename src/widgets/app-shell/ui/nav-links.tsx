'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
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
  const pathname = usePathname()
  return function isActive(match: string) {
    return pathname === match || pathname.startsWith(`${match}/`)
  }
}

export function NavLinks({ items, onNavigate }: { items: ShellNavItem[]; onNavigate?: () => void }) {
  const isActive = useIsActive()
  return items.map((item) => (
    <Link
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
    </Link>
  ))
}
