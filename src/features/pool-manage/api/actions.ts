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
    const kind = String(formData.get('kind') ?? '')
    const value = String(formData.get('value') ?? '')
      .trim()
      .slice(0, 30)
    if (!roleId || !value) return { ok: false, message: '후보를 골라 주세요.' }
    let ref: { person_id?: string; unit_id?: string; label?: string }
    let name = value
    if (kind === 'person') {
      const { data: person } = await supabase.from('people').select('id, name').eq('id', value).maybeSingle()
      if (!person) return { ok: false, message: '등록된 사람이 아니에요.' }
      ref = { person_id: person.id }
      name = person.name
    } else if (kind === 'unit') {
      const { data: unit } = await supabase.from('units').select('id').eq('id', value).maybeSingle()
      if (!unit) return { ok: false, message: '등록된 팀·부서가 아니에요.' }
      ref = { unit_id: unit.id }
      name = String(formData.get('name') ?? '팀·부서')
    } else if (kind === 'label') {
      ref = { label: value }
    } else return { ok: false, message: '후보를 골라 주세요.' }
    const column = Object.keys(ref)[0] as keyof typeof ref
    const { data: existing } = await supabase
      .from('duty_role_candidates')
      .select('id')
      .eq('role_id', roleId)
      .eq(column, ref[column] as string)
      .or(`valid_to.is.null,valid_to.gte.${seoulToday()}`)
      .limit(1)
      .maybeSingle()
    if (existing) return { ok: false, message: `${name}은 이미 후보예요.` }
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
    else
      await supabase
        .from('duty_role_candidates')
        .update({ valid_to: addDays(today, -1) })
        .eq('id', id)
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
