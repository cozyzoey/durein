import { createServerFn } from '@tanstack/react-start'

import { requireAdmin } from '@durein/platform/viewer.server'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { formData } from '@durein/platform/form-data'
import { FEATURES } from '@/shared/config/features'
import type { SaveResult } from '@/shared/lib/use-row-saves'

import { type Feedback, joinTags, MAX_NOTE, MAX_TAGS, splitTags, STATUS_LABELS } from '../model/feedback'
import { ROLE_UNCONFIRMED } from '../model/member-status'
import { CHANGED, DELETED, saveMemberStatus, UNDO_BLOCKED } from './save-member-status'

const ROLES = Object.keys(ROLE_LABELS) as AppRole[]

export const setMemberStatus = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const [role, seen] = ['role', 'seen'].map((name) => ROLES.find((known) => known === data.get(name)))
    if (!role || !seen) return { ok: false, message: '없는 상태예요.' }
    const seenAt = data.get('seen_at') as string | null
    return saveMemberStatus(supabase, String(data.get('id')), role, seen, seenAt, data.has('undoing'))
  })

type RoleInput = { userId: string; feature: string; role: string; on: boolean; seenAt: string; undoing: boolean }

const DB_REJECTED = '22023'

export const setFeatureRole = createServerFn({ method: 'POST' })
  .validator((input: RoleInput) => input)
  .handler(async ({ data: { userId, feature, role, on, seenAt, undoing } }): Promise<SaveResult> => {
    const { supabase } = await requireAdmin()
    if (!FEATURES.some(({ id, roles }) => id === feature && Object.hasOwn(roles, role))) {
      return { ok: false, message: '없는 권한이에요.' }
    }
    const { data: member, error: unread } = await supabase
      .from('profiles')
      .select('updated_at')
      .eq('id', userId)
      .maybeSingle()
    if (unread) return { ok: false, message: '권한을 저장하지 못했어요.' }
    if (!member) return DELETED
    if (member.updated_at !== seenAt) return undoing ? UNDO_BLOCKED : CHANGED
    const { data: savedAt, error } = await supabase.rpc('admin_set_module_role', {
      p_user_id: userId,
      p_module: feature,
      p_role: role,
      p_on: on,
    })
    if (!error) return { ok: true, message: '저장했어요.', savedAt: String(savedAt) }
    if (!error.code) return { ok: false, message: ROLE_UNCONFIRMED }
    return { ok: false, message: error.code === DB_REJECTED ? `${error.message}.` : '권한을 저장하지 못했어요.' }
  })

export const setMemberPerson = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const { data: savedAt, error } = await supabase.rpc('admin_set_member_person', {
      p_user_id: String(data.get('id')),
      p_person_id: String(data.get('person_id')),
    })
    if (error) return { ok: false, message: '이름을 저장하지 못했어요.' }
    return { ok: true, message: '이름을 저장했어요.', savedAt: String(savedAt) }
  })

const FEEDBACK_CHANGED = '그사이 값이 바뀌어 저장하지 않았어요. 지금 값을 확인해 주세요.'

function feedbackChange(field: string, value: string) {
  if (field === 'status') return Object.hasOwn(STATUS_LABELS, value) ? { status: value } : '없는 상태예요.'
  if (field === 'tags') {
    const tags = splitTags(value)
    return tags.length > MAX_TAGS ? `태그는 ${MAX_TAGS}개까지 저장할 수 있어요.` : { tags }
  }
  if (field === 'note') {
    return value.length > MAX_NOTE ? `메모는 ${MAX_NOTE}자까지 저장할 수 있어요.` : { admin_note: value || null }
  }
  return '의견을 저장하지 못했어요.'
}

function savedFeedback(row: Pick<Feedback, 'status' | 'tags' | 'admin_note'>, field: string) {
  if (field === 'status') return row.status
  return field === 'tags' ? joinTags(row.tags) : (row.admin_note ?? '').replaceAll('\r\n', '\n')
}

export const updateFeedback = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }): Promise<SaveResult> => {
    const { supabase } = await requireAdmin()
    const id = String(data.get('id'))
    const field = String(data.get('field'))
    const value = String(data.get('value') ?? '').replaceAll('\r\n', '\n')
    const seen = String(data.get('seen') ?? '').replaceAll('\r\n', '\n')
    const change = feedbackChange(field, value)
    if (typeof change === 'string') return { ok: false, message: change }

    for (let tries = 0; tries < 3; tries++) {
      const { data: row, error: readError } = await supabase
        .from('feedback')
        .select('status, tags, admin_note, xmin')
        .eq('id', id)
        .maybeSingle()
      if (readError || !row) break
      if (savedFeedback(row, field) !== seen) return { ok: false, message: FEEDBACK_CHANGED }
      const { data: saved, error } = await supabase
        .from('feedback')
        .update(change)
        .eq('id', id)
        .eq('xmin', row.xmin)
        .select('id')
      if (error) break
      if (saved.length > 0) return { ok: true, message: '의견을 저장했어요.' }
    }
    return { ok: false, message: '의견을 저장하지 못했어요.' }
  })
