import type { ReactNode } from 'react'

import { cn } from './lib/utils'

export const PAGE_X = 'px-4 md:px-8 lg:px-12'

export const PAGE_FILL =
  'flex h-dvh min-h-136 w-full flex-col max-md:-mb-[calc(5.5rem+env(safe-area-inset-bottom))] max-md:[&_:is(a,button,input,select,textarea)]:scroll-mb-28'

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        'mx-auto flex w-full max-w-320 flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-5 pb-3 md:pt-8 md:pb-5',
        PAGE_X,
        className,
      )}
    >
      <div className="mr-auto min-w-0">
        <h1 className="text-[28px] font-extrabold tracking-tight whitespace-nowrap md:text-[34px] lg:text-[40px]">
          {title}
        </h1>
        {description && <p className="text-muted-foreground mt-1 text-base">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function PageBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-320', PAGE_X, className)}>{children}</div>
}
