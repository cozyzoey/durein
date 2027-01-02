import type { SupabaseClient } from '@supabase/supabase-js'

import type { AppRole } from '@durein/platform/viewer'

import { STATUS_DONE, STATUS_UNCONFIRMED, statusOf } from '../model/member-status'

export const STATUS_CHANGED = 'PT409'
const FAILED = { ok: false, message: '저장하지 못했어요. 다시 눌러 주세요.' }
const UNCONFIRMED = { ok: false, message: STATUS_UNCONFIRMED }
export const DELETED = { ok: false, message: '지워진 계정이라 저장하지 못했어요.' }
export const UNDO_BLOCKED = {
  ok: false,
  message: '그사이 계정이 바뀌어 되돌리지 않았어요. 지금 이름과 권한을 확인해 주세요.',
}
export const CHANGED = {
  ok: false,
  message: '그사이 계정이 바뀌어 저장하지 않았어요. 지금 이름과 권한을 확인해 주세요.',
}

export async function saveMemberStatus(
  supabase: SupabaseClient,
  id: string,
  role: AppRole,
  seen: AppRole,
  seenAt: string | null,
  undoing: boolean,
) {
  const stale = undoing ? UNDO_BLOCKED : CHANGED
  const [from, to] = [statusOf({ role: seen }), statusOf({ role })]
  const savedBefore = seenAt ? { p_saved_at: seenAt } : {}
  const { data: savedAt, error: rejected } =
    undoing && from === 'pending' && to === 'approved'
      ? await supabase.rpc('admin_change_member_role', { p_user_id: id, p_from: seen, p_to: role, ...savedBefore })
      : await supabase.rpc('admin_set_member_status', { p_user_id: id, p_from: from, p_to: to, ...savedBefore })
  const changed = rejected?.code === STATUS_CHANGED
  if (rejected?.code && !changed) return FAILED
  const { data: saved, error: unread } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  if (unread) return changed ? stale : UNCONFIRMED
  if (!saved) return DELETED
  if (changed) return stale
  const now = statusOf(saved as { role: AppRole })
  if (rejected) return now === from ? FAILED : UNCONFIRMED
  if (now !== to) return FAILED
  return { ok: true, message: STATUS_DONE[to], savedAt: String(savedAt) }
}
