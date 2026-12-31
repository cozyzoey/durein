import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'

import { type ShellNavItem, useActiveHref } from './nav-links'

export function MobileNav({ items }: { items: ShellNavItem[] }) {
  const active = useActiveHref(items)
  const index = items.findIndex((item) => item.href === active)
  return (
    <nav className="fixed inset-x-1 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-0.5rem)] rounded-full bg-white/70 p-1 shadow-[0_0_0_0.5px_rgb(25_31_40/0.08),0_2px_12px_rgb(25_31_40/0.08)] backdrop-blur-[2px] backdrop-saturate-[1.8] md:hidden">
      <span
        aria-hidden
        className={cn(
          'bg-highlight absolute top-1 left-1 h-12 rounded-full transition-[translate,opacity] duration-400 ease-[cubic-bezier(0.32,1.25,0.5,1)] motion-reduce:transition-none',
          index < 0 && 'opacity-0',
        )}
        style={{ width: `calc((100% - 0.5rem) / ${items.length})`, translate: `${Math.max(index, 0) * 100}% 0` }}
      />
      {items.map((item, i) => (
        <AppLink
          key={item.href}
          href={item.href}
          aria-label={item.label}
          aria-current={i === index ? 'page' : undefined}
          className={cn(
            'press text-muted-foreground/80 relative flex h-12 w-17 min-w-0 items-center justify-center rounded-full transition-colors duration-300',
            i === index && 'text-highlight-foreground [&_svg]:stroke-[2.4]',
          )}
        >
          {item.icon}
        </AppLink>
      ))}
    </nav>
  )
}
