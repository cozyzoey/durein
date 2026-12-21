import { type ComponentProps, forwardRef, type ReactNode } from 'react'

import { cn } from '@/shared/lib/utils'

export const FloatingBar = forwardRef<HTMLDivElement, ComponentProps<'div'>>(function FloatingBar(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="toolbar"
      onMouseDown={(event) => {
        if (!(event.target as HTMLElement).closest('select,input')) event.preventDefault()
      }}
      className={cn(
        'bg-popover text-popover-foreground z-50 flex max-w-[calc(100vw-16px)] flex-wrap items-center gap-0.5 rounded-2xl p-1 shadow-[0_2px_6px_rgb(25_31_40/0.12),0_10px_30px_rgb(25_31_40/0.14)]',
        className,
      )}
      {...props}
    />
  )
})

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
        active && 'bg-highlight text-primary',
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
      className="bg-muted h-11 rounded-xl px-2.5 text-base font-semibold"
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
