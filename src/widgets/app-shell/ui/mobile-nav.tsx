import { AppLink } from '@/shared/ui/app-link'
import { cn } from '@/shared/lib/utils'

import { type ShellNavItem, useIsActive } from './nav-links'

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const isActive = useIsActive()
  const primary = items.filter((item) => item.primary)
  const index = primary.findIndex((item) => isActive(item.match))
  return (
    <nav className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 rounded-full border border-white/70 bg-white/70 p-1 shadow-[inset_1px_1px_0_rgb(255_255_255/0.9),inset_-1px_-1px_0_rgb(25_31_40/0.06),0_0_0_0.5px_rgb(25_31_40/0.08),0_2px_12px_rgb(25_31_40/0.08)] backdrop-blur-[1px] backdrop-saturate-[1.8] md:hidden">
      <span
        aria-hidden
        className={cn(
          'absolute top-1 left-1 h-12 w-17 rounded-full bg-highlight transition-[translate,opacity] duration-400 ease-[cubic-bezier(0.32,1.25,0.5,1)] motion-reduce:transition-none',
          index < 0 && 'opacity-0',
        )}
        style={{ translate: `${Math.max(index, 0) * 100}% 0` }}
      />
      {primary.map((item, i) => (
        <AppLink
          key={item.href}
          href={item.href}
          aria-label={item.label}
          aria-current={i === index ? 'page' : undefined}
          className={cn(
            'press relative flex h-12 w-17 items-center justify-center rounded-full text-muted-foreground/80 transition-colors duration-300',
            i === index && 'text-primary [&_svg]:stroke-[2.4]',
          )}
        >
          {item.icon}
        </AppLink>
      ))}
    </nav>
  )
}
