import '@tanstack/react-start/server-only'

import { redirect } from '@tanstack/react-router'

import { PRIVATE_CACHE } from '@/shared/config/cache'
import { canSeeUnreleased, isReleasedBoard, RELEASED_HOME } from '@/shared/config/release'
import { createClient, createPublicClient } from '@/shared/lib/supabase/server'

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

export async function requireUnreleasedEditor() {
  const auth = await requireEditor()
  if (!canSeeUnreleased(auth.viewer)) throw new Error('편집 권한이 없어요.')
  return auth
}

export function requireBoardEditor(board: string) {
  return isReleasedBoard(board) ? requireEditor() : requireUnreleasedEditor()
}

export async function requireAdmin() {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.isAdmin) throw new Error('관리자 권한이 없어요.')
  return { supabase, viewer }
}

export async function guardPage(next: string, need: 'member' | 'editor' | 'unreleased' | 'admin') {
  const supabase = createClient()
  const viewer = await readViewer(supabase)
  if (!viewer.userId) throw redirect({ href: `/login?next=${encodeURIComponent(next)}` })
  if (need === 'unreleased' && !canSeeUnreleased(viewer)) throw redirect({ href: RELEASED_HOME })
  if ((need === 'editor' || need === 'unreleased') && !viewer.isEditor) throw redirect({ href: '/me' })
  if (need === 'admin' && !viewer.isAdmin) throw redirect({ href: '/settings' })
  return { supabase, viewer }
}

export async function guardUnreleased() {
  if (!canSeeUnreleased(await readViewer())) throw redirect({ href: RELEASED_HOME })
  return createPublicClient(PRIVATE_CACHE)
}

export async function guardBoard(board: string) {
  return isReleasedBoard(board) ? createPublicClient() : guardUnreleased()
}
