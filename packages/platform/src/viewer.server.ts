import '@tanstack/react-start/server-only'

import { redirect } from '@tanstack/react-router'

import { PRIVATE_CACHE } from './cache'
import { canSeeUnreleased, RELEASED_HOME } from './release'
import { createClient, createPublicClient } from './supabase/server'

import { ANONYMOUS, type AppRole, canEdit, type EditFeature, type Viewer } from './viewer'

function groupRoles(members: { module: string; role: string }[]) {
  const roles: Viewer['moduleRoles'] = {}
  for (const { module, role } of members) (roles[module] ??= []).push(role)
  return roles
}

export async function readViewer(supabase = createClient()): Promise<Viewer> {
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return ANONYMOUS
  const [{ data: profile }, { data: members }] = await Promise.all([
    supabase.from('profiles').select('display_name, role').eq('id', claims.sub).maybeSingle(),
    supabase.from('module_members').select('module, role').eq('user_id', claims.sub),
  ])
  const role = (profile?.role ?? 'pending') as AppRole
  const moduleRoles = role === 'pending' || role === 'rejected' ? {} : groupRoles(members ?? [])
  return {
    userId: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    displayName: profile?.display_name ?? '',
    role,
    isAdmin: moduleRoles.accounts?.includes('admin') ?? false,
    moduleRoles,
  }
}

export async function requireEditor(feature: EditFeature) {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!canEdit(viewer, feature)) throw new Error('편집 권한이 없어요.')
  return { supabase, viewer }
}

export async function requireUnreleasedEditor() {
  const auth = await requireEditor('bulletin')
  if (!canSeeUnreleased(auth.viewer)) throw new Error('편집 권한이 없어요.')
  return auth
}

export async function requireAdmin() {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.isAdmin) throw new Error('관리자 권한이 없어요.')
  return { supabase, viewer }
}

export async function guardPage(next: string, need: 'member' | 'unreleased' | 'accounts' | EditFeature) {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.userId) throw redirect({ href: `/login?next=${encodeURIComponent(next)}` })
  if (need === 'unreleased' && !canSeeUnreleased(viewer)) throw redirect({ href: RELEASED_HOME })
  if (need === 'accounts') {
    if (!viewer.isAdmin) throw redirect({ href: '/settings' })
  } else if (need !== 'member' && !canEdit(viewer, need === 'unreleased' ? 'bulletin' : need)) {
    throw redirect({ href: '/me' })
  }
  return { supabase, viewer }
}

export async function guardUnreleased() {
  if (!canSeeUnreleased(await readViewer())) throw redirect({ href: RELEASED_HOME })
  return createPublicClient(PRIVATE_CACHE)
}
