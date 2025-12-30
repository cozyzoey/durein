import { type HTMLAttributes } from 'react'

import { cn } from '@/shared/lib'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'secondary' | 'special'
}

export function Badge({
  className,
  variant = 'primary',
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-block rounded-full px-2.5 py-0.5 text-base font-semibold',
        variant === 'primary' && 'bg-[#c97a5c] text-white',
        variant === 'secondary' && 'bg-slate-500 text-white',
        variant === 'special' && 'bg-purple-500 text-white',
        className
      )}
      {...props}
    />
  )
}
