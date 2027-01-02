import { Button } from '@durein/ui/button'

export function ConfirmButtons({
  label,
  question,
  action,
  disabled,
  onConfirm,
  onCancel,
}: {
  label: string
  question?: string
  action: string
  disabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      {question && <p className="w-full text-base [overflow-wrap:anywhere] break-keep">{question}</p>}
      <Button
        type="button"
        className="h-auto min-h-11 max-w-full shrink px-4 text-base whitespace-normal"
        disabled={disabled}
        onClick={onConfirm}
      >
        {action}
      </Button>
      <Button type="button" variant="outline" className="h-11 px-4 text-base" autoFocus onClick={onCancel}>
        취소
      </Button>
    </div>
  )
}
