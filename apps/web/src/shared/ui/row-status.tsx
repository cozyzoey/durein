import { Check, CircleAlert, LoaderCircle, Pencil } from 'lucide-react'

import { cn } from '@durein/ui/lib/utils'

import type { SaveState } from '../lib/use-row-saves'

const STEPS = {
  editing: { text: '저장 전', icon: Pencil },
  saving: { text: '저장 중', icon: LoaderCircle },
  saved: { text: '저장됨', icon: Check },
  failed: { text: '저장 안 됨', icon: CircleAlert },
  unsure: { text: '확인 필요', icon: CircleAlert },
}

export function RowStatus({
  state,
  className,
}: {
  state?: { cell: string; step: SaveState['step'] | 'editing' }
  className?: string
}) {
  const step = state && STEPS[state.step]
  const bad = state?.step === 'failed' || state?.step === 'unsure'
  return (
    <div
      role="status"
      className={cn(
        'flex h-11 items-center justify-end gap-1 text-base whitespace-nowrap',
        bad ? 'text-destructive font-semibold' : 'text-muted-foreground',
        className,
      )}
    >
      {step && (
        <>
          <step.icon className={cn('size-4 shrink-0', state.step === 'saving' && 'animate-spin')} aria-hidden />
          {state.cell} {step.text}
        </>
      )}
    </div>
  )
}
