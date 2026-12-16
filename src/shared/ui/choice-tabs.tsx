import { cn } from '@/shared/lib/utils'

export function ChoiceTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: { key: T; label: string }[]
  value: T
  onChange: (key: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn('grid gap-2', className)}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = item.key === value
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'press h-12 rounded-[14px] bg-muted text-base font-semibold text-muted-foreground transition-[color,background-color,box-shadow,transform] duration-200',
              active && 'bg-highlight font-bold text-primary shadow-[inset_0_0_0_2px_var(--color-primary)]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
