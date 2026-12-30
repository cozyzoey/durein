import { Pencil } from 'lucide-react'
import type { ComponentProps } from 'react'

import { useAutosaveText } from '@/shared/lib/use-autosave-text'
import { Input } from '@durein/ui/input'
import { cn } from '@durein/ui/lib/utils'

export function InlineInput({
  value,
  onSave,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'> & {
  value: string
  onSave: (next: string) => Promise<boolean>
}) {
  const { draft, setDraft, commit, reset } = useAutosaveText(value, async (text) => {
    const next = text.trim()
    return !next || next === value || onSave(next)
  })

  return (
    <label className="flex max-w-full min-w-0 cursor-text items-center">
      <Input
        {...props}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={async () => {
          if (!(await commit())) reset()
        }}
        onKeyDown={(e) => {
          const input = e.currentTarget
          if (e.key === 'Enter') input.blur()
          if (e.key === 'Escape') {
            reset()
            requestAnimationFrame(() => input.blur())
          }
        }}
        className={cn(
          'hover:border-input field-sizing-content h-11 w-auto min-w-14 border-transparent text-base shadow-none md:text-base',
          className,
        )}
      />
      <Pencil className="text-muted-foreground size-4 shrink-0" aria-hidden />
    </label>
  )
}
