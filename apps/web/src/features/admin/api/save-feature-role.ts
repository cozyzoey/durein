import type { SupabaseClient } from '@supabase/supabase-js'

import type { SaveResult } from '@/shared/lib/use-row-saves'
import type { AppRole } from '@durein/platform/viewer'

import { ROLE_UNCONFIRMED, statusOf } from '../model/member-status'
import { CHANGED, DELETED, STATUS_CHANGED, UNDO_BLOCKED } from './save-member-status'

export type RoleInput = {
  userId: string
  feature: string
  role: string
  on: boolean
  seenAt: string
  undoing: boolean
}

const DB_REJECTED = '22023'
const FAILED = { ok: false, message: '권한을 저장하지 못했어요.' }

function claimUnchanged(supabase: SupabaseClient, userId: string, member: { role: AppRole }, seenAt: string) {
  const status = statusOf(member)
  return supabase.rpc('admin_set_member_status', {
    p_user_id: userId,
    p_from: status,
    p_to: status,
    p_saved_at: seenAt,
  })
}

export async function saveFeatureRole(
  supabase: SupabaseClient,
  { userId, feature, role, on, seenAt, undoing }: RoleInput,
): Promise<SaveResult> {
  const { data: member, error: unread } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (unread) return FAILED
  if (!member) return DELETED
  const { error: stale } = await claimUnchanged(supabase, userId, member as { role: AppRole }, seenAt)
  if (stale?.code === STATUS_CHANGED) return undoing ? UNDO_BLOCKED : CHANGED
  if (stale) return FAILED
  const { data: savedAt, error } = await supabase.rpc('admin_set_module_role', {
    p_user_id: userId,
    p_module: feature,
    p_role: role,
    p_on: on,
  })
  if (!error) return { ok: true, message: '저장했어요.', savedAt: String(savedAt) }
  if (!error.code) return { ok: false, message: ROLE_UNCONFIRMED }
  return error.code === DB_REJECTED ? { ok: false, message: `${error.message}.` } : FAILED
}
