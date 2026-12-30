import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@durein/ui/lib/utils'

export function ToolButton({
  label,
  active,
  danger,
  className,
  children,
  ...props
}: ComponentProps<'button'> & { label: string; active?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={typeof children === 'string' ? undefined : label}
      aria-pressed={active ?? undefined}
      className={cn(
        'hover:bg-accent inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2.5 text-base font-semibold whitespace-nowrap disabled:opacity-40 [&_svg]:size-5',
        active && 'bg-highlight text-highlight-foreground',
        danger && 'text-destructive',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function ToolSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="bg-secondary h-11 rounded-xl px-2.5 text-base font-semibold"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export function ToolDivider() {
  return <span aria-hidden className="bg-border mx-1 h-6 w-px" />
}

export function ToolLabel({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground px-2.5 text-base font-semibold whitespace-nowrap">{children}</span>
}
