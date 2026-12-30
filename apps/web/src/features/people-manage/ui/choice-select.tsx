import { useState } from 'react'

import { cn } from '@durein/ui/lib/utils'

export function ChoiceSelect({
  label,
  value,
  empty,
  options,
  onSave,
  className,
}: {
  label: string
  value: string | null
  empty: string
  options: { id: string; name: string }[]
  onSave: (value: string) => Promise<boolean>
  className?: string
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const shown = picked ?? value ?? ''
  return (
    <select
      value={shown}
      onChange={async (event) => {
        const next = event.target.value
        setPicked(next)
        await onSave(next)
        setPicked((current) => (current === next ? null : current))
      }}
      aria-label={label}
      className={cn(
        'bg-background hover:border-input focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full min-w-0 rounded-md border px-2 text-base text-ellipsis outline-none focus-visible:ring-[3px] disabled:opacity-60 xl:border-transparent xl:bg-transparent',
        className,
      )}
    >
      <option value="">{empty}</option>
      {shown && !options.some((o) => o.id === shown) && <option value={shown}>(목록에 없음)</option>}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  )
}
