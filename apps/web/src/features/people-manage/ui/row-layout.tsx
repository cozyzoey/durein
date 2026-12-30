import type { ComponentProps, ReactNode } from 'react'

import { BodyCell, NameCell } from '@durein/ui/data-table'
import { cn } from '@durein/ui/lib/utils'

export const STACKED_TABLE = 'max-xl:block xl:w-full xl:min-w-225 xl:table-fixed'
export const STACKED_HEAD = 'max-xl:hidden'
export const STACKED_BODY = 'max-xl:block'
export const STACKED_ROW =
  'align-top max-xl:grid max-xl:grid-cols-[minmax(0,1fr)_auto_auto] max-xl:gap-x-2 max-xl:gap-y-1 max-xl:border-b max-xl:px-4 max-xl:py-2'

const STACKED_CELL = 'max-xl:block max-xl:min-w-0 max-xl:border-0 max-xl:p-0'

export function RowName({ className, ...props }: ComponentProps<'th'>) {
  return (
    <NameCell className={cn('px-0.5', STACKED_CELL, 'max-xl:static max-xl:bg-transparent', className)} {...props} />
  )
}

export function RowCell({ className, ...props }: ComponentProps<'td'>) {
  return <BodyCell className={cn('px-2', STACKED_CELL, className)} {...props} />
}

export function ChipCell({
  title,
  titleAbove = false,
  className,
  children,
}: {
  title: string
  titleAbove?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <RowCell className={cn('max-xl:col-span-full max-xl:flex max-xl:gap-x-2', titleAbove && 'flex-wrap', className)}>
      <span
        aria-hidden
        className={cn(
          'text-muted-foreground flex min-h-11 shrink-0 items-center self-start text-base break-keep xl:hidden',
          titleAbove ? 'w-full' : 'w-12',
        )}
      >
        {title}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </RowCell>
  )
}
