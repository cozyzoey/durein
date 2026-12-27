import type { ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export const TABLE_HEAD =
  'bg-border text-muted-foreground border-foreground/15 sticky top-0 z-20 h-11 border-b-2 px-3 text-left text-base font-semibold whitespace-nowrap'

export const NAME_HEAD = 'left-0 z-30 border-r-2'

export const NAME_CELL = 'bg-muted border-foreground/15 sticky left-0 z-10 border-r-2'

export function ManageTable({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className="relative overflow-auto overscroll-x-contain border-y max-md:-mx-4 max-md:max-h-[calc(100dvh-12rem)] pointer-coarse:[scrollbar-width:none]">
      <table
        className={cn(
          'w-full table-fixed border-separate border-spacing-0 text-base md:min-w-[900px] [&_tbody_td]:border-b [&_tbody_tr:last-child>td]:border-b-0',
          className,
        )}
      >
        {children}
      </table>
    </div>
  )
}
