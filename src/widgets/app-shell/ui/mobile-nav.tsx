import { AppLink } from '@/shared/ui/app-link'
import { cn } from '@/shared/lib/utils'

import { type ShellNavItem, useIsActive } from './nav-links'

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const isActive = useIsActive()
  const primary = items.filter((item) => item.primary)
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg rounded-t-3xl bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgb(25_31_40/0.08)] backdrop-blur md:hidden">
      <div className="grid h-17 grid-cols-4">
        {primary.map((item) => (
          <AppLink
            key={item.href}
            href={item.href}
            className={cn(
              'press flex flex-col items-center justify-center gap-1 text-base font-semibold text-muted-foreground/80',
              isActive(item.match) && 'text-primary',
            )}
          >
            {item.icon}
            {item.label}
          </AppLink>
        ))}
      </div>
    </nav>
  )
}
