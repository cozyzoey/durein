import { useHydrated } from '@tanstack/react-router'
import { type FormEvent, useState, useTransition } from 'react'

import { toFormData } from '@durein/platform/form-data'
import { notify } from '@durein/platform/notify'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { Button } from '@durein/ui/button'

import { setMemberRole } from '../api/actions'
import { ROLE_UNCONFIRMED } from '../model/member-role'

export function MemberRoleForm({ id, role, isSelf }: { id: string; role: AppRole; isSelf: boolean }) {
  const save = useFormAction(setMemberRole)
  const [pending, start] = useTransition()
  const ready = useHydrated()
  const [picked, setPicked] = useState(role)
  const [saved, setSaved] = useState(role)
  if (saved !== role) {
    setSaved(role)
    setPicked(role)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    start(async () => {
      try {
        const result = await save(toFormData({ id, role: picked }))
        void notify(result.ok ? 'success' : 'error', result.message)
      } catch {
        void notify('error', ROLE_UNCONFIRMED)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} autoComplete="off" className="flex gap-2">
      <select
        value={picked}
        onChange={(e) => setPicked(e.target.value as AppRole)}
        className="bg-background h-11 rounded-md border px-2 text-base"
        aria-label="권한"
        disabled={!ready || isSelf || pending}
      >
        {(['pending', 'editor', 'admin'] as AppRole[]).map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        variant="outline"
        className="h-11 text-base"
        disabled={!ready || isSelf || picked === role}
        pending={pending}
      >
        바꾸기
      </Button>
    </form>
  )
}
