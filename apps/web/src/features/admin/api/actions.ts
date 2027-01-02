import { createServerFn } from '@tanstack/react-start'

import { requireAdmin } from '@durein/platform/viewer.server'
import { type AppRole, ROLE_LABELS } from '@durein/platform/viewer'
import { formData } from '@durein/platform/form-data'
import { MODULES } from '@/shared/config/modules'
import type { SaveResult } from '@/shared/lib/use-row-saves'

import { type Feedback, joinTags, MAX_NOTE, MAX_TAGS, splitTags, STATUS_LABELS } from '../model/feedback'
import { saveMemberRole } from './save-member-role'

const ROLES = Object.keys(ROLE_LABELS) as AppRole[]

export const setMemberRole = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const [role, seen] = ['role', 'seen'].map((name) => ROLES.find((known) => known === data.get(name)))
    if (!role || !seen) return { ok: false, message: '없는 권한이에요.' }
    const seenAt = data.get('seen_at') as string | null
    return saveMemberRole(supabase, String(data.get('id')), role, seen, seenAt, data.has('undoing'))
  })

export const setModuleRole = createServerFn({ method: 'POST' })
  .validator((input: { userId: string; module: string; role: string; on: boolean }) => input)
  .handler(async ({ data: { userId, module, role, on } }) => {
    const { supabase } = await requireAdmin()
    if (!MODULES.some(({ id, roles }) => id === module && Object.hasOwn(roles, role))) {
      throw new Error('없는 메뉴 역할이에요.')
    }
    const row = { user_id: userId, module, role }
    const { error } = on
      ? await supabase.from('module_members').upsert(row, { ignoreDuplicates: true })
      : await supabase.from('module_members').delete().match(row)
    return error ? { ok: false, message: '메뉴 역할을 저장하지 못했어요.' } : { ok: true, message: '저장했어요.' }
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
