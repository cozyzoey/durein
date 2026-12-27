import { type ComponentProps, useState } from 'react'

import { cn } from '@durein/ui/lib/utils'
import { Input } from '@durein/ui/input'

export function InlineInput({
  value,
  onSave,
  required,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'> & {
  value: string
  onSave: (next: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState(value)
  const [source, setSource] = useState(value)
  const [saving, setSaving] = useState(false)
  if (source !== value) {
    setSource(value)
    setDraft(value)
  }

  async function commit() {
    const next = draft.trim()
    if (next === value) return setDraft(value)
    if (required && !next) return setDraft(value)
    setSaving(true)
    const ok = await onSave(next)
    setSaving(false)
    setDraft(ok ? next : value)
  }

  return (
    <Input
      {...props}
      required={required}
      value={draft}
      aria-busy={saving}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setDraft(value)
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur())
        }
      }}
      className={cn(
        'hover:border-input h-11 border-transparent text-base shadow-none aria-busy:opacity-60 md:text-base',
        className,
      )}
    />
  )
}
