import { type ButtonHTMLAttributes, forwardRef } from 'react'

import { cn } from '@/shared/lib'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'edit' | 'purple' | 'ghost' | 'danger'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ className, variant = 'primary', ...props }, ref) {
    return (
      <button
        ref={ref}
        className={cn(
          'rounded-md border-none px-3 py-1.5 text-base font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2',
          variant === 'primary' && 'bg-slate-800 text-white hover:bg-slate-900',
          variant === 'edit' &&
            'bg-slate-100 text-slate-600 hover:bg-slate-200',
          variant === 'purple' &&
            'bg-purple-500 text-white hover:bg-purple-600',
          variant === 'ghost' &&
            'bg-transparent text-slate-500 hover:bg-slate-100',
          variant === 'danger' && 'bg-red-500 text-white hover:bg-red-600',
          className
        )}
        {...props}
      />
    )
  }
)
