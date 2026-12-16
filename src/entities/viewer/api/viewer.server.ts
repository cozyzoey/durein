import '@tanstack/react-start/server-only'

import { redirect } from '@tanstack/react-router'

import { createClient } from '@/shared/lib/supabase/server'

import { ANONYMOUS, type AppRole, type Viewer } from '../model/types'

export async function readViewer(supabase = createClient()): Promise<Viewer> {
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return ANONYMOUS
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, role')
    .eq('id', claims.sub)
    .maybeSingle()
  const role = (profile?.role ?? 'pending') as AppRole
  return {
    userId: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    displayName: profile?.display_name ?? '',
    role,
    isEditor: role === 'editor' || role === 'admin',
    isAdmin: role === 'admin',
  }
}

export async function requireEditor() {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.isEditor) throw new Error('편집 권한이 없어요.')
  return { supabase, viewer }
}

export async function requireAdmin() {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.isAdmin) throw new Error('관리자 권한이 없어요.')
  return { supabase, viewer }
}

export async function guardPage(next: string, need: 'member' | 'editor' | 'admin') {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.userId) throw redirect({ href: `/login?next=${encodeURIComponent(next)}` })
  if (need === 'editor' && !viewer.isEditor) throw redirect({ href: '/me' })
  if (need === 'admin' && !viewer.isAdmin) throw redirect({ href: '/settings' })
  return { supabase, viewer }
}
