import { forwardRef, type TextareaHTMLAttributes } from 'react'

import { cn } from '@/shared/lib'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[60px] w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#c97a5c] focus:ring-1 focus:ring-[#c97a5c]',
        className
      )}
      {...props}
    />
  )
})
