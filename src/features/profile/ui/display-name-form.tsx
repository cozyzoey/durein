import { useActionState } from 'react'

import { refreshViewer } from '@/entities/viewer/model/use-viewer'
import { useFormAction } from '@/shared/lib/use-form-action'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

import { updateDisplayName } from '../api/actions'

export function DisplayNameForm({ initial }: { initial: string }) {
  const run = useFormAction(updateDisplayName)
  const [state, action, pending] = useActionState(async (_: unknown, data: FormData) => {
    const result = await run(data)
    if (result.ok) await refreshViewer()
    return result
  }, null)
  return (
    <form action={action} className="flex flex-col gap-2">
      <Label htmlFor="display_name" className="text-base">
        표시 이름
      </Label>
      <p className="text-muted-foreground text-base">변경 이력에 이 이름으로 남아요. 예: 홍길동 집사</p>
      <div className="flex gap-2">
        <Input
          id="display_name"
          name="display_name"
          defaultValue={initial}
          maxLength={40}
          className="h-11 text-base"
          required
        />
        <Button type="submit" className="h-11 text-base" disabled={pending}>
          저장
        </Button>
      </div>
      {state && (
        <p className={state.ok ? 'text-muted-foreground text-base' : 'text-destructive text-base'}>{state.message}</p>
      )}
    </form>
  )
}
