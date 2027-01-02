import type { SupabaseClient } from '@supabase/supabase-js'

import type { AppRole } from '@durein/platform/viewer'

import { ROLE_UNCONFIRMED, TO_ROLE } from '../model/member-role'

const ROLE_CHANGED = 'PT409'
const FAILED = { ok: false, message: '권한을 바꾸지 못했어요.' }
const UNCONFIRMED = { ok: false, message: ROLE_UNCONFIRMED }
const DELETED = { ok: false, message: '지워진 계정이라 권한을 바꾸지 못했어요.' }
const UNDO_BLOCKED = {
  ok: false,
  message: '그사이 계정이 바뀌어 되돌리지 않았어요. 지금 권한을 확인해 주세요.',
}
const CHANGED = { ok: false, message: '그사이 계정이 바뀌어 저장하지 않았어요. 지금 이름과 권한을 확인해 주세요.' }

export async function saveMemberRole(
  supabase: SupabaseClient,
  id: string,
  role: AppRole,
  seen: AppRole,
  seenAt: string | null,
  undoing: boolean,
) {
  const stale = undoing ? UNDO_BLOCKED : CHANGED
  const { data: savedAt, error: rejected } = await supabase.rpc('admin_change_member_role', {
    p_user_id: id,
    p_from: seen,
    p_to: role,
    ...(seenAt && { p_saved_at: seenAt }),
  })
  const changed = rejected?.code === ROLE_CHANGED
  if (rejected?.code && !changed) return FAILED
  const { data: saved, error: unread } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  if (unread) return changed ? stale : UNCONFIRMED
  if (!saved) return DELETED
  if (changed) return stale
  if (rejected) return saved.role === seen ? FAILED : UNCONFIRMED
  if (saved.role !== role) return FAILED
  return { ok: true, message: `${TO_ROLE[role]} 바꿨어요`, savedAt: String(savedAt) }
}
