import { type ReactNode, useActionState } from 'react'

import { useFormAction } from '@/shared/lib/use-form-action'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

type Result = { ok: boolean; message: string } | null

export function ActionForm({
  action,
  submit,
  children,
  className,
}: {
  action: (opts: { data: FormData }) => Promise<Result>
  submit: string
  children: ReactNode
  className?: string
}) {
  const run = useFormAction(action)
  const [state, formAction, pending] = useActionState((_: Result, data: FormData) => run(data), null)
  return (
    <form action={formAction} className={cn('flex flex-wrap items-end gap-2', className)}>
      {children}
      <Button type="submit" className="h-11 text-base" disabled={pending}>
        {submit}
      </Button>
      {state?.message && (
        <p className={cn('w-full text-base', state.ok ? 'text-muted-foreground' : 'text-destructive')}>
          {state.message}
        </p>
      )}
    </form>
  )
}
