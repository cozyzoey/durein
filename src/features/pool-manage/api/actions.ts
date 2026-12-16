
import { createServerFn } from '@tanstack/react-start'

import { requireEditor } from '@/entities/viewer/api/viewer.server'
import { addDays, seoulToday } from '@/shared/lib/dates'
import { formData as asFormData } from '@/shared/lib/form-data'

type Result = { ok: boolean; message: string } | null

export const addCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<Result> => {
    const { supabase } = await requireEditor()
    const roleId = String(formData.get('role_id') ?? '')
    const name = String(formData.get('name') ?? '').trim().slice(0, 30)
    if (!roleId || !name) return { ok: false, message: '이름을 입력해 주세요.' }
    const { data: unitName } = await supabase.from('unit_names').select('unit_id').eq('name', name).limit(1).maybeSingle()
    let ref: { person_id?: string; unit_id?: string; label?: string }
    if (unitName) ref = { unit_id: unitName.unit_id }
    else {
      const { data: person } = await supabase.from('people').select('id').eq('name', name).limit(1).maybeSingle()
      if (person) ref = { person_id: person.id }
      else if (formData.get('as') === 'label') ref = { label: name }
      else {
        const created = await supabase.from('people').insert({ name }).select('id').single()
        if (created.error) return { ok: false, message: '사람을 만들지 못했어요.' }
        ref = { person_id: created.data.id }
      }
    }
    const { data: last } = await supabase
      .from('duty_role_candidates')
      .select('position')
      .eq('role_id', roleId)
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle()
    const { error } = await supabase
      .from('duty_role_candidates')
      .insert({ role_id: roleId, ...ref, position: (last?.position ?? -1) + 1, valid_from: seoulToday() })
    return error ? { ok: false, message: '추가하지 못했어요.' } : { ok: true, message: `${name} 추가` }
  })

export const endCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }) => {
    const { supabase } = await requireEditor()
    const id = String(formData.get('id') ?? '')
    const today = seoulToday()
    const { data } = await supabase.from('duty_role_candidates').select('valid_from').eq('id', id).single()
    if (data && data.valid_from >= today) await supabase.from('duty_role_candidates').delete().eq('id', id)
    else await supabase.from('duty_role_candidates').update({ valid_to: addDays(today, -1) }).eq('id', id)
  })

export const moveCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }) => {
    const { supabase } = await requireEditor()
    const roleId = String(formData.get('role_id') ?? '')
    const id = String(formData.get('id') ?? '')
    const delta = Number(formData.get('delta')) === -1 ? -1 : 1
    const today = seoulToday()
    const { data } = await supabase
      .from('duty_role_candidates')
      .select('id, position')
      .eq('role_id', roleId)
      .or(`valid_to.is.null,valid_to.gte.${today}`)
      .order('position')
    const list = data ?? []
    const index = list.findIndex((c) => c.id === id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= list.length) return
    ;[list[index], list[target]] = [list[target], list[index]]
    await Promise.all(list.map((c, i) => supabase.from('duty_role_candidates').update({ position: i }).eq('id', c.id)))
  })

export const togglePrimary = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }) => {
    const { supabase } = await requireEditor()
    const id = String(formData.get('id') ?? '')
    const value = formData.get('value') === 'true'
    await supabase.from('duty_role_candidates').update({ is_primary: value }).eq('id', id)
  })
