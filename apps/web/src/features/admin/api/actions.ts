import { createServerFn } from '@tanstack/react-start'

import { requireAdmin } from '@durein/platform/viewer.server'
import type { AppRole } from '@durein/platform/viewer'
import { formData } from '@durein/platform/form-data'
import { MODULES } from '@/shared/config/modules'

import { MAX_NOTE, MAX_TAGS, STATUS_LABELS } from '../model/feedback-status'
import { saveMemberRole, undoMemberRole } from './save-member-role'

const ROLES: AppRole[] = ['pending', 'editor', 'admin']

export const setMemberRole = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const role = String(data.get('role')) as AppRole
    if (!ROLES.includes(role)) return { ok: false, message: '없는 권한이에요.' }
    const id = String(data.get('id'))
    const from = ROLES.find((known) => known === data.get('undo_from'))
    return from ? undoMemberRole(supabase, id, role, from) : saveMemberRole(supabase, id, role)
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
    const { error } = await supabase.rpc('admin_set_member_person', {
      p_user_id: String(data.get('id')),
      p_person_id: String(data.get('person_id')),
    })
    return error ? { ok: false, message: '이름을 저장하지 못했어요.' } : { ok: true, message: '이름을 저장했어요.' }
  })

export const updateFeedback = createServerFn({ method: 'POST' })
  .validator(formData)
  .handler(async ({ data }) => {
    const { supabase } = await requireAdmin()
    const status = String(data.get('status'))
    if (!Object.hasOwn(STATUS_LABELS, status)) return { ok: false, message: '없는 상태예요.' }
    const tags = String(data.get('tags') ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    if (tags.length > MAX_TAGS) return { ok: false, message: `태그는 ${MAX_TAGS}개까지 저장할 수 있어요.` }
    const note = String(data.get('admin_note') ?? '').replaceAll('\r\n', '\n')
    if (note.length > MAX_NOTE) return { ok: false, message: `메모는 ${MAX_NOTE}자까지 저장할 수 있어요.` }
    const { error } = await supabase
      .from('feedback')
      .update({ status, tags, admin_note: note || null })
      .eq('id', String(data.get('id')))
      .select('id')
      .single()
    return error ? { ok: false, message: '의견을 저장하지 못했어요.' } : { ok: true, message: '의견을 저장했어요.' }
  })
