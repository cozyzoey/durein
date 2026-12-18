import { AppLink } from '@/shared/ui/app-link'
import { cn } from '@/shared/lib/utils'

import { type ShellNavItem, useIsActive } from './nav-links'

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const isActive = useIsActive()
  const primary = items.filter((item) => item.primary)
  return (
    <nav className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-4 gap-1 rounded-full border border-white/60 bg-linear-to-b from-white/60 to-white/35 p-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_0_0_0.5px_rgb(25_31_40/0.08),0_10px_30px_rgb(25_31_40/0.16)] backdrop-blur-2xl backdrop-saturate-[1.8] md:hidden">
      {primary.map((item) => {
        const active = isActive(item.match)
        return (
          <AppLink
            key={item.href}
            href={item.href}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'press flex h-12 items-center justify-center rounded-full text-muted-foreground/80 transition-colors',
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
