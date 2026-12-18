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
      className={cn('bg-muted grid gap-1 rounded-[14px] p-1', className)}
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
              'press text-muted-foreground h-11 rounded-[11px] text-base font-semibold transition-[color,background-color,box-shadow,transform] duration-200',
              active && 'bg-background text-primary font-bold shadow-[0_1px_3px_rgb(25_31_40/0.12)]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
