import { type ButtonHTMLAttributes, forwardRef } from 'react'

import { cn } from '@/shared/lib'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'edit' | 'purple' | 'ghost'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ className, variant = 'primary', ...props }, ref) {
    return (
      <button
        ref={ref}
        className={cn(
          'rounded-md border-none px-3 py-1.5 text-base font-medium transition-all',
          variant === 'primary' && 'bg-[#c97a5c] text-white hover:bg-[#b5614a]',
          variant === 'edit' &&
            'bg-slate-100 text-slate-600 hover:bg-slate-200',
          variant === 'purple' &&
            'bg-purple-500 text-white hover:bg-purple-600',
          variant === 'ghost' &&
            'bg-transparent text-slate-500 hover:bg-slate-100',
          className
        )}
        {...props}
      />
    )
  }
)
