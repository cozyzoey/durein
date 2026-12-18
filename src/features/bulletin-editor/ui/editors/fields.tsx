import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { useId } from 'react'

import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} className="text-muted-foreground text-base">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 text-base"
      />
    </div>
  )
}

export function AreaField({
  label,
  value,
  onChange,
  rows = 3,
  placeholder,
  onPaste,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  onPaste?: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-muted-foreground text-base">
        {label}
      </Label>
      <Textarea
        id={id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onPaste={onPaste}
        onChange={(e) => onChange(e.target.value)}
        className="text-base"
      />
    </div>
  )
}

export function RowTools({
  onUp,
  onDown,
  onRemove,
  canUp,
  canDown,
}: {
  onUp: () => void
  onDown: () => void
  onRemove: () => void
  canUp: boolean
  canDown: boolean
}) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        onClick={onUp}
        disabled={!canUp}
        aria-label="위로"
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        onClick={onDown}
        disabled={!canDown}
        aria-label="아래로"
      >
        <ArrowDown />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-destructive size-11"
        onClick={onRemove}
        aria-label="삭제"
      >
        <Trash2 />
      </Button>
    </div>
  )
}
