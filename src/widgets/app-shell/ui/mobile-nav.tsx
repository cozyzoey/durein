import { AppLink } from '@/shared/ui/app-link'
import { cn } from '@/shared/lib/utils'

import { type ShellNavItem, useIsActive } from './nav-links'

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const isActive = useIsActive()
  const primary = items.filter((item) => item.primary)
  return (
    <nav className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 gap-1 rounded-full bg-background/70 p-1.5 shadow-[0_0_0_1px_rgb(25_31_40/0.06),0_8px_28px_rgb(25_31_40/0.14)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
      {primary.map((item) => {
        const active = isActive(item.match)
        return (
          <AppLink
            key={item.href}
            href={item.href}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'press flex size-12 items-center justify-center rounded-full text-muted-foreground/80 transition-colors',
              active && 'bg-primary/10 text-primary [&_svg]:stroke-[2.4]',
            )}
          >
            {item.icon}
          </AppLink>
        )
      })}
    </nav>
  )
}
