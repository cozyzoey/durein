import type { SupabaseClient } from '@supabase/supabase-js'

import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'

import { ROLE_UNCONFIRMED } from '../model/member-role'

const FAILED = { ok: false, message: '권한을 바꾸지 못했어요.' }

const DELETED = { ok: false, message: '지워진 계정이라 권한을 바꾸지 못했어요.' }

export async function undoMemberRole(supabase: SupabaseClient, id: string, role: AppRole, from: AppRole) {
  const { data: now, error } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  if (error) return FAILED
  if (!now) return DELETED
  if (now.role !== from) return { ok: false, message: '그사이 권한이 다시 바뀌어 되돌리지 않았어요.' }
  return saveMemberRole(supabase, id, role)
}

export async function saveMemberRole(supabase: SupabaseClient, id: string, role: AppRole) {
  const { error: rejected } = await supabase.rpc('admin_set_member_role', { p_user_id: id, p_role: role })
  if (rejected?.code) return FAILED
  const { data: saved, error: unread } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  if (unread) return { ok: false, message: ROLE_UNCONFIRMED }
  if (!saved) return DELETED
  return saved.role === role ? { ok: true, message: `${ROLE_LABELS[role]}로 바꿨어요` } : FAILED
}
