import '@tanstack/react-start/server-only'

import { redirect } from '@tanstack/react-router'

import { hasModuleRole, isModuleVisible, type Module } from './module'
import { createClient } from './supabase/server'
import { readViewer } from './viewer.server'

async function readModuleViewer<Role extends string>(module: Module<Role>, roles: NoInfer<Role>[]) {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  return { supabase, viewer, allowed: isModuleVisible(module, viewer) && hasModuleRole(module, viewer, roles) }
}

export async function guardModule<Role extends string>(
  module: Module<Role>,
  next: string,
  roles: NoInfer<Role>[] = [],
) {
  const { supabase, viewer, allowed } = await readModuleViewer(module, roles)
  if (!viewer.userId) throw redirect({ href: `/login?next=${encodeURIComponent(next)}` })
  if (!allowed) throw redirect({ href: '/me' })
  return { supabase, viewer }
}

export async function requireModule<Role extends string>(module: Module<Role>, roles: NoInfer<Role>[] = []) {
  const { supabase, viewer, allowed } = await readModuleViewer(module, roles)
  if (!allowed) throw new Error(`${module.name} 권한이 없어요.`)
  return { supabase, viewer }
}
