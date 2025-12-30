import { forwardRef, type InputHTMLAttributes } from 'react'

import { cn } from '@/shared/lib'

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#c97a5c] focus:ring-1 focus:ring-[#c97a5c]',
        className
      )}
      {...props}
    />
  )
})
