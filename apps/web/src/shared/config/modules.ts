import { canOpenModule, isModuleVisible, type Module } from '@durein/platform/module'
import type { Viewer } from '@durein/platform/viewer'

const manifests = import.meta.glob<Module>('../../../../../modules/*/module.ts', { eager: true, import: 'module' })

export const MODULES = Object.values(manifests)

export function grantableModules(modules = MODULES, isDev?: boolean) {
  return modules.filter((module) => isModuleVisible(module, { isAdmin: true }, isDev))
}

export function openModules(viewer: Viewer) {
  return MODULES.filter((module) => canOpenModule(module, viewer))
}
