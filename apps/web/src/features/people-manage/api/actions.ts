import { createServerFn } from '@tanstack/react-start'

import type { SaveResult } from '@/shared/lib/use-row-saves'
import { seoulToday } from '@durein/platform/dates'
import { formData as asFormData } from '@durein/platform/form-data'
import { requireEditor } from '@durein/platform/viewer.server'

import { isTitle } from '../model/titles'
import { nameOn } from '../model/unit'

const SINCE_ALWAYS = '1900-01-01'
const CHANGED_BY_OTHER = '그사이 값이 바뀌어 저장하지 않았어요. 지금 값을 확인해 주세요.'
const ALREADY_GONE = '이미 빠져 있어요.'
const BLOCKED_DELETES: Record<string, string> = {
  '고칠 수 없는 표의 담당자예요':
    '섬김표나 봉사표 담당자로 들어 있어 지울 수 없어요. 그 표의 편집자에게 먼저 빼 달라고 해 주세요.',
  '계정에 연결된 교인이에요':
    '로그인 계정과 연결된 사람이라 지울 수 없어요. 상태를 쉼으로 바꾸거나 관리자에게 부탁해 주세요.',
}
const MEMBER_COLUMNS = 'id, unit_id, person_id, valid_from, valid_to, is_leader'

function text(formData: FormData, key: string, max = 60) {
  return String(formData.get(key) ?? '')
    .trim()
    .slice(0, max)
}

function fail(message: string): SaveResult {
  return { ok: false, message }
}

function done(undoData?: string): SaveResult {
  return { ok: true, message: '저장했어요.', undoData }
}

export const addPerson = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const name = text(formData, 'name', 30)
    const title = text(formData, 'title', 20)
    if (!name) return fail('이름을 입력해 주세요.')
    if (title && !isTitle(title)) return fail('직분은 목록에서 골라 주세요.')
    const { data, error } = await supabase
      .from('people')
      .insert({ name, title: title || null })
      .select('id')
      .single()
    return error ? fail('추가하지 못했어요.') : done(data.id)
  })

export const updatePerson = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const id = text(formData, 'id', 40)
    const field = text(formData, 'field')
    const value = text(formData, 'value', 30)
    const seen = String(formData.get('seen') ?? '')
    const people = supabase.from('people')
    let request
    if (field === 'name') {
      if (!value) return fail('이름을 입력해 주세요.')
      request = people.update({ name: value }).eq('id', id).eq('name', seen)
    } else if (field === 'title') {
      if (value && !isTitle(value)) return fail('직분은 목록에서 골라 주세요.')
      const update = people.update({ title: value || null }).eq('id', id)
      request = seen ? update.eq('title', seen) : update.or('title.is.null,title.eq.""')
    } else if (field === 'active') {
      request = people
        .update({ active: value === 'on' })
        .eq('id', id)
        .eq('active', seen === 'on')
    } else return fail('저장하지 못했어요.')
    const { data, error } = await request.select('id')
    if (error) return fail('저장하지 못했어요.')
    return data.length > 0 ? done() : fail(CHANGED_BY_OTHER)
  })

export const deletePerson = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const { data, error } = await supabase
      .from('people')
      .delete()
      .eq('id', text(formData, 'id', 40))
      .select('id')
    if (error) return fail(BLOCKED_DELETES[error.message] ?? '지우지 못했어요.')
    return data.length > 0 ? done() : fail('지우지 못했어요.')
  })

export const createUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const name = text(formData, 'name', 30)
    const kind = text(formData, 'kind', 20)
    if (!name || !['team', 'department', 'group'].includes(kind)) return fail('이름과 종류를 확인해 주세요.')
    const parentId = kind === 'team' ? text(formData, 'parent_id', 40) || null : null
    const { data, error } = await supabase.from('units').insert({ kind, parent_id: parentId }).select('id').single()
    if (error) return fail('만들지 못했어요.')
    const { error: nameError } = await supabase
      .from('unit_names')
      .insert({ unit_id: data.id, name, valid_from: SINCE_ALWAYS })
    if (!nameError) return done(data.id)
    await supabase.from('units').delete().eq('id', data.id)
    return fail('만들지 못했어요.')
  })

export const setUnitParent = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const seen = text(formData, 'seen', 40)
    const update = supabase
      .from('units')
      .update({ parent_id: text(formData, 'parent_id', 40) || null })
      .eq('id', text(formData, 'unit_id', 40))
    const { data, error } = await (seen ? update.eq('parent_id', seen) : update.is('parent_id', null)).select('id')
    if (error) return fail('상위 부서를 바꾸지 못했어요.')
    return data.length > 0 ? done() : fail(CHANGED_BY_OTHER)
  })

export const renameUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const unitId = text(formData, 'unit_id', 40)
    const name = text(formData, 'name', 30)
    const undoingId = text(formData, 'name_id', 40)
    if (!unitId || !name) return fail('새 이름을 입력해 주세요.')
    const unitNames = supabase.from('unit_names')
    const { data: names, error: readError } = await unitNames.select('id, name, valid_from').eq('unit_id', unitId)
    if (readError) return fail('이름을 바꾸지 못했어요.')
    const target = undoingId ? names.find(({ id }) => id === undoingId) : nameOn(names, seoulToday())
    if (!target && !undoingId) {
      const added = await unitNames.insert({ unit_id: unitId, name, valid_from: SINCE_ALWAYS }).select('id').single()
      return added.error ? fail('이름을 바꾸지 못했어요.') : done(added.data.id)
    }
    if (target?.name !== formData.get('seen')) return fail(CHANGED_BY_OTHER)
    const { data, error } = await unitNames.update({ name }).eq('id', target.id).eq('name', target.name).select('id')
    if (error) return fail('이름을 바꾸지 못했어요.')
    return data.length > 0 ? done(target.id) : fail(CHANGED_BY_OTHER)
  })

export const deleteUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const { data, error } = await supabase
      .from('units')
      .delete()
      .eq('id', text(formData, 'id', 40))
      .select('id')
    if (error) return fail(BLOCKED_DELETES[error.message] ?? '지우지 못했어요.')
    return data.length > 0 ? done() : fail('지우지 못했어요.')
  })

export const addMember = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const member = { unit_id: text(formData, 'unit_id', 40), person_id: text(formData, 'person_id', 40) }
    const today = seoulToday()
    const { data: found, error: findError } = await supabase
      .from('unit_members')
      .select('id')
      .match(member)
      .lte('valid_from', today)
      .or(`valid_to.is.null,valid_to.gte.${today}`)
      .limit(1)
    if (findError) return fail('추가하지 못했어요.')
    if (found.length > 0) return fail('이미 들어 있어요.')
    const { data, error } = await supabase
      .from('unit_members')
      .insert({ ...member, valid_from: SINCE_ALWAYS })
      .select('id')
      .single()
    return error ? fail('추가하지 못했어요.') : done(data.id)
  })

export const removeMember = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const { data, error } = await supabase
      .from('unit_members')
      .delete()
      .eq('id', text(formData, 'id', 40))
      .select(MEMBER_COLUMNS)
      .maybeSingle()
    if (error) return fail('빼지 못했어요.')
    return data ? done(JSON.stringify(data)) : fail(ALREADY_GONE)
  })

export const restoreMember = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const { id, unit_id, person_id, valid_from, valid_to, is_leader } = JSON.parse(String(formData.get('row')))
    const { error } = await supabase
      .from('unit_members')
      .insert({ id, unit_id, person_id, valid_from, valid_to, is_leader })
    return error ? fail('되돌리지 못했어요.') : done()
  })

export const setLeader = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { supabase } = await requireEditor('people')
    const { data, error } = await supabase
      .from('unit_members')
      .update({ is_leader: formData.get('leader') === 'on' })
      .eq('id', text(formData, 'id', 40))
      .select('id')
    if (error) return fail('바꾸지 못했어요.')
    return data.length > 0 ? done() : fail('그사이 구성원에서 빠졌어요.')
  })
