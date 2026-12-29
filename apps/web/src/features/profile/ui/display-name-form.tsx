import { useActionState } from 'react'

import { refreshViewer } from '@durein/platform/use-viewer'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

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
      <p className="text-muted-foreground text-base">
        변경 이력에 이 이름으로 남고, 섬김표에서 내 이름을 찾을 때도 써요. 예: 홍길동
      </p>
      <div className="flex gap-2">
        <Input
          id="display_name"
          name="display_name"
          defaultValue={initial}
          maxLength={40}
          className="h-11 text-base"
          required
        />
        <Button type="submit" className="h-11 text-base" pending={pending}>
          저장
        </Button>
      </div>
      {state && (
        <p className={state.ok ? 'text-muted-foreground text-base' : 'text-destructive text-base'}>{state.message}</p>
      )}
    </form>
  )
}
