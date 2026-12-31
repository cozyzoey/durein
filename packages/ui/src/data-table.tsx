import { type ComponentProps, type RefObject, useEffect, useRef } from 'react'

import { useAxisLock } from './lib/use-axis-lock'
import { cn } from './lib/utils'

export const PAGE_SCROLL =
  'min-h-64 flex-1 overscroll-auto max-md:-mx-4 max-md:pb-[calc(11rem+env(safe-area-inset-bottom))]'

export const PAGE_TABLE = `${PAGE_SCROLL} border-t`

export function DataTable({
  ref,
  className,
  tableClassName,
  children,
}: Pick<ComponentProps<'div'>, 'className' | 'children'> & {
  ref?: RefObject<HTMLDivElement | null>
  tableClassName?: string
}) {
  const own = useRef<HTMLDivElement>(null)
  const scroller = ref ?? own
  useAxisLock(scroller)

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.dataset.scrollRestorationId = Math.random().toString(36).slice(2)
    el.scrollTo({ top: 0, left: 0 })
  }, [scroller])

  return (
    <div
      ref={scroller}
      className={cn('relative overflow-auto overscroll-contain pointer-coarse:[scrollbar-width:none]', className)}
    >
      <table
        className={cn(
          '[&_:is(tr,td)]:border-table-line min-w-full border-separate border-spacing-0 text-base',
          tableClassName,
        )}
      >
        {children}
      </table>
    </div>
  )
}

export function HeadCell({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      className={cn(
        'bg-table-head border-foreground/15 sticky top-0 z-20 h-11 border-b-2 px-3 text-left font-semibold whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}

export function CornerCell({ className, ...props }: ComponentProps<'th'>) {
  return <HeadCell className={cn('left-0 z-30 border-r-2', className)} {...props} />
}

export function NameCell({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="row"
      className={cn(
        'bg-table-side border-foreground/15 sticky left-0 z-10 border-r-2 border-b px-3 py-1 text-left font-semibold whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}

export function BodyCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-b px-3 py-1', className)} {...props} />
}
