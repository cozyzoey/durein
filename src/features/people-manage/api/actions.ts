import { createServerFn } from '@tanstack/react-start'

import { requireEditor } from '@/entities/viewer/api/viewer.server'
import { isIsoDate, seoulToday } from '@/shared/lib/dates'
import { formData as asFormData } from '@/shared/lib/form-data'

type Result = { ok: boolean; message: string } | null

function text(formData: FormData, key: string, max = 60) {
  return String(formData.get(key) ?? '')
    .trim()
    .slice(0, max)
}

function dateOr(formData: FormData, key: string, fallback: string) {
  const value = String(formData.get(key) ?? '')
  return isIsoDate(value) ? value : fallback
}

function done(message: string): Result {
  return { ok: true, message }
}

export const savePerson = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const id = text(formData, 'id', 40)
    const name = text(formData, 'name', 30)
    if (!name) return { ok: false, message: '이름을 입력해 주세요.' }
    const row = { name, title: text(formData, 'title', 20) || null, active: formData.get('active') !== 'off' }
    const { error } = id
      ? await supabase.from('people').update(row).eq('id', id)
      : await supabase.from('people').insert(row)
    return error ? { ok: false, message: '저장하지 못했어요.' } : done('저장했어요.')
  })

export const createUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const name = text(formData, 'name', 30)
    const kind = text(formData, 'kind', 20)
    if (!name || !['team', 'department', 'group'].includes(kind))
      return { ok: false, message: '이름과 종류를 확인해 주세요.' }
    const from = dateOr(formData, 'from', seoulToday())
    const parentId = kind === 'team' ? text(formData, 'parent_id', 40) || null : null
    const { data, error } = await supabase
      .from('units')
      .insert({ kind, active_from: from, parent_id: parentId })
      .select('id')
      .single()
    if (error) return { ok: false, message: '만들지 못했어요.' }
    const { error: nameError } = await supabase
      .from('unit_names')
      .insert({ unit_id: data.id, name, valid_from: '1900-01-01' })
    return nameError ? { ok: false, message: '이름을 저장하지 못했어요.' } : done('만들었어요.')
  })

export const setUnitParent = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const unitId = text(formData, 'unit_id', 40)
    const parentId = text(formData, 'parent_id', 40) || null
    if (!unitId) return { ok: false, message: '팀을 확인해 주세요.' }
    const { error } = await supabase.from('units').update({ parent_id: parentId }).eq('id', unitId)
    return error ? { ok: false, message: '상위 부서를 바꾸지 못했어요.' } : done('상위 부서를 바꿨어요.')
  })

export const renameUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const unitId = text(formData, 'unit_id', 40)
    const name = text(formData, 'name', 30)
    if (!unitId || !name) return { ok: false, message: '새 이름을 입력해 주세요.' }
    const { error } = await supabase
      .from('unit_names')
      .upsert(
        { unit_id: unitId, name, valid_from: dateOr(formData, 'from', seoulToday()) },
        { onConflict: 'unit_id,valid_from' },
      )
    return error
      ? { ok: false, message: '바꾸지 못했어요.' }
      : done('이름을 바꿨어요. 이전 날짜에는 예전 이름이 보여요.')
  })

export const addMember = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const unitId = text(formData, 'unit_id', 40)
    const personId = text(formData, 'person_id', 40)
    const name = text(formData, 'person', 30)
    if (!unitId || (!name && !personId)) return { ok: false, message: '이름을 입력해 주세요.' }
    let { data: person } = personId
      ? await supabase.from('people').select('id').eq('id', personId).maybeSingle()
      : await supabase.from('people').select('id').eq('name', name).limit(1).maybeSingle()
    if (!person && personId) return { ok: false, message: '등록된 사람이 아니에요.' }
    if (!person) {
      const created = await supabase.from('people').insert({ name }).select('id').single()
      if (created.error) return { ok: false, message: '사람을 만들지 못했어요.' }
      person = created.data
    }
    const { error } = await supabase.from('unit_members').insert({
      unit_id: unitId,
      person_id: person.id,
      valid_from: dateOr(formData, 'from', seoulToday()),
      is_leader: formData.get('leader') === 'on',
    })
    return error
      ? { ok: false, message: '추가하지 못했어요.' }
      : done(name ? `${name}을 추가했어요.` : '소속을 추가했어요.')
  })

export const endMembership = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }) => {
    const { supabase } = await requireEditor()
    const id = text(formData, 'id', 40)
    await supabase
      .from('unit_members')
      .update({ valid_to: dateOr(formData, 'to', seoulToday()) })
      .eq('id', id)
  })

export const closeUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const unitId = text(formData, 'unit_id', 40)
    const mergedInto = text(formData, 'merged_into', 40) || null
    const { error } = await supabase
      .from('units')
      .update({ active_to: dateOr(formData, 'to', seoulToday()), merged_into: mergedInto })
      .eq('id', unitId)
    return error ? { ok: false, message: '바꾸지 못했어요.' } : done(mergedInto ? '합쳤어요.' : '종료했어요.')
  })

export const deletePerson = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const { data, error } = await supabase
      .from('people')
      .delete()
      .eq('id', text(formData, 'id', 40))
      .select('id')
    return error || !data?.length ? { ok: false, message: '지우지 못했어요.' } : done('지웠어요.')
  })

export const deleteUnit = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const { data, error } = await supabase
      .from('units')
      .delete()
      .eq('id', text(formData, 'id', 40))
      .select('id')
    return error || !data?.length ? { ok: false, message: '지우지 못했어요.' } : done('지웠어요.')
  })
