import { useRouter } from '@tanstack/react-router'
import { useActionState } from 'react'

import { refreshViewer } from '@durein/platform/use-viewer'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

import { updateDisplayName } from '../api/actions'

export function WelcomeForm({ next }: { next: string }) {
  const router = useRouter()
  const [state, action, pending] = useActionState(async (_: unknown, data: FormData) => {
    const result = await updateDisplayName({ data })
    if (result.ok) {
      await refreshViewer()
      await router.navigate({ href: next, replace: true })
    }
    return result
  }, null)
  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-base leading-relaxed">교인 명단과 연결할 수 있게 실명을 적어 주세요. 처음 한 번만 물어봐요.</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="display_name" className="text-base">
          이름
        </Label>
        <Input
          id="display_name"
          name="display_name"
          autoComplete="name"
          maxLength={40}
          className="h-12 text-base"
          placeholder="홍길동"
          required
        />
      </div>
      {state && !state.ok && <p className="text-destructive text-base">{state.message}</p>}
      <Button type="submit" size="lg" className="h-12 text-base" pending={pending}>
        시작하기
      </Button>
    </form>
  )
}
