import { forwardRef, type SelectHTMLAttributes } from 'react'

import { cn } from '@/shared/lib'

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        "bg-[url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2394a3b8' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e\")] w-full appearance-none rounded-md border border-slate-200 bg-slate-50 bg-[length:1.5em] bg-[right_0.5rem_center] bg-no-repeat px-3 py-2 pr-10 text-sm text-slate-700 outline-none focus:border-slate-400 focus:ring-1 focus:ring-slate-400",
        className
      )}
      {...props}
    />
  )
})
