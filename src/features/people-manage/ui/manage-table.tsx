import { type ReactNode, useEffect, useRef } from 'react'

import { useAxisLock } from '@/shared/lib/use-axis-lock'
import { cn } from '@/shared/lib/utils'

export const TABLE_HEAD =
  'bg-border text-muted-foreground border-foreground/15 sticky top-0 z-20 h-11 border-b-2 px-3 text-left text-base font-semibold whitespace-nowrap'

export const NAME_HEAD = 'left-0 z-30 border-r-2'

export const NAME_CELL = 'bg-muted border-foreground/15 sticky left-0 z-10 border-r-2'

export function ManageTable({ className, children }: { className?: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  useAxisLock(scroller)

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.dataset.scrollRestorationId = Math.random().toString(36).slice(2)
    el.scrollTo({ top: 0, left: 0 })
  }, [])

  return (
    <div
      ref={scroller}
      className="relative max-h-[calc(100dvh-12rem)] overflow-auto border-t max-md:-mx-4 max-md:overscroll-contain max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:border-b pointer-coarse:[scrollbar-width:none]"
    >
      <table
        className={cn(
          'w-full table-fixed border-separate border-spacing-0 text-base md:min-w-[900px] [&_tbody_td]:border-b md:[&_tbody_tr:last-child>td]:border-b-0',
          className,
        )}
      >
        {children}
      </table>
    </div>
  )
}
