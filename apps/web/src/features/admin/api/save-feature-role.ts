import type { SupabaseClient } from '@supabase/supabase-js'

import type { SaveResult } from '@/shared/lib/use-row-saves'

import { ROLE_UNCONFIRMED } from '../model/member-status'
import { CHANGED, STATUS_CHANGED, UNDO_BLOCKED } from './save-member-status'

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

export async function saveFeatureRole(
  supabase: SupabaseClient,
  { userId, feature, role, on, seenAt, undoing }: RoleInput,
): Promise<SaveResult> {
  const { data: savedAt, error } = await supabase.rpc('admin_set_module_role', {
    p_user_id: userId,
    p_module: feature,
    p_role: role,
    p_on: on,
    p_saved_at: seenAt,
  })
  if (!error) return { ok: true, message: '저장했어요.', savedAt: String(savedAt) }
  if (!error.code) return { ok: false, message: ROLE_UNCONFIRMED }
  if (error.code === STATUS_CHANGED) return undoing ? UNDO_BLOCKED : CHANGED
  return error.code === DB_REJECTED ? { ok: false, message: `${error.message}.` } : FAILED
}
