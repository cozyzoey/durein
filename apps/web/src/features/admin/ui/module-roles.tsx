import { notify } from '@durein/platform/notify'
import { Checkbox } from '@durein/ui/checkbox'
import { useRouter } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useTransition } from 'react'

import { MODULES } from '@/shared/config/modules'

import { setModuleRole } from '../api/actions'

export function ModuleRoles({ userId, granted }: { userId: string; granted: string[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function toggle(module: string, role: string, on: boolean) {
    startTransition(async () => {
      try {
        await setModuleRole({ data: { userId, module, role, on } })
        await router.invalidate()
      } catch {
        await notify('error', '메뉴 역할을 저장하지 못했어요.')
      }
    })
  }

  if (MODULES.length === 0) return null
  return (
    <details className="group w-full">
      <summary className="text-muted-foreground flex h-11 w-fit cursor-pointer items-center gap-1 text-base font-semibold">
        메뉴 역할 {granted.length > 0 ? `${granted.length}개` : '없음'}
        <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="flex flex-col gap-2 pb-2">
        {MODULES.map((module) => (
          <li key={module.id} className="flex flex-wrap items-center gap-x-5">
            <span className="min-w-24 text-base font-semibold">{module.name}</span>
            {Object.entries(module.roles).map(([role, label]) => (
              <label key={role} className="flex h-11 items-center gap-2 text-base">
                <Checkbox
                  checked={granted.includes(`${module.id}:${role}`)}
                  disabled={pending}
                  onCheckedChange={(checked) => toggle(module.id, role, checked === true)}
                />
                {label}
              </label>
            ))}
          </li>
        ))}
      </ul>
    </details>
  )
}
