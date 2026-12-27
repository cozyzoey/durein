import type { LucideIcon } from 'lucide-react'

import { canSeeUnreleased } from './release'
import type { Viewer } from './viewer'

export type Module<Role extends string = string> = {
  id: string
  name: string
  icon: LucideIcon
  release: 'dev' | 'admin' | 'open'
  roles: Record<Role, string>
}

export function defineModule<const Role extends string>(module: Module<Role>) {
  return module
}

export function isModuleVisible(
  module: Pick<Module, 'release'>,
  viewer: Pick<Viewer, 'isAdmin'>,
  isDev = import.meta.env.DEV,
) {
  if (module.release === 'open') return true
  return module.release === 'dev' ? isDev : canSeeUnreleased(viewer, isDev)
}

export function hasModuleRole(module: Pick<Module, 'id'>, viewer: Pick<Viewer, 'moduleRoles'>, roles: string[] = []) {
  const mine = viewer.moduleRoles[module.id] ?? []
  return roles.length === 0 ? mine.length > 0 : roles.some((role) => mine.includes(role))
}

export function canOpenModule(module: Module, viewer: Viewer, isDev = import.meta.env.DEV) {
  return isModuleVisible(module, viewer, isDev) && hasModuleRole(module, viewer)
}
