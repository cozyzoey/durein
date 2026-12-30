import type { Change, SaveChange } from '@/shared/lib/use-row-saves'
import { grantableModules } from '@/shared/config/modules'
import { Checkbox } from '@durein/ui/checkbox'

import { setModuleRole } from '../api/actions'
import { type Member, memberLabel } from '../model/member'

const GRANTABLE = grantableModules()

export function ModuleRoles({
  member,
  granted,
  disabled,
  onSave,
}: {
  member: Member
  granted: string[]
  disabled: boolean
  onSave: SaveChange
}) {
  function change(module: (typeof GRANTABLE)[number], role: string, on: boolean, done: string): Change {
    return {
      key: `${module.id}:${role}`,
      cell: '역할',
      save: () => setModuleRole({ data: { userId: member.id, module: module.id, role, on } }),
      done: `${memberLabel(member)} 계정 · ${module.name} ${module.roles[role]} 역할을 ${done}`,
      unsure: '메뉴 역할이 바뀌었는지 확인하지 못했어요. 새로고침해 확인해 주세요.',
    }
  }

  function toggle(module: (typeof GRANTABLE)[number], role: string, on: boolean) {
    void onSave({
      ...change(module, role, on, on ? '줬어요' : '뺐어요'),
      undo: change(module, role, !on, '되돌렸어요'),
    })
  }

  if (GRANTABLE.length === 0) return null
  return (
    <div role="group" aria-label={`${memberLabel(member)} 메뉴 역할`} className="col-span-full flex flex-wrap gap-x-5">
      <span className="text-muted-foreground flex h-11 items-center text-base">메뉴 역할</span>
      {GRANTABLE.map((module) => (
        <div key={module.id} className="flex flex-wrap items-center gap-x-4">
          <span className="text-base font-semibold">{module.name}</span>
          {Object.entries(module.roles).map(([role, label]) => (
            <label key={role} className="flex h-11 items-center gap-2 text-base">
              <Checkbox
                checked={granted.includes(`${module.id}:${role}`)}
                disabled={disabled}
                onCheckedChange={(checked) => toggle(module, role, checked === true)}
              />
              {label}
            </label>
          ))}
        </div>
      ))}
    </div>
  )
}
