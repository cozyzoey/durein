import { createServerFn } from '@tanstack/react-start'

import { listRoles } from '@/entities/duty/api/queries'
import { shortRoleName } from '@/entities/duty/model/grid'
import { type BoardId, isBoardId, roleActiveOn } from '@/entities/duty/model/types'
import type { SaveResult } from '@/shared/lib/use-row-saves'
import { requireEditor } from '@durein/platform/viewer.server'
import { addDays, seoulToday } from '@durein/platform/dates'
import { formData as asFormData } from '@durein/platform/form-data'
import { createClient, createPublicClient } from '@durein/platform/supabase/server'

import { candidateName, reorderIds } from '../model/candidates'
import { listActiveCandidates } from './load-pools.server'

async function requireRoleEditor(roleId: string) {
  const { data } = await createClient().from('duty_roles').select('board_id').eq('id', roleId).maybeSingle()
  if (!data) throw new Error('없는 역할이에요.')
  return requireEditor(data.board_id as BoardId)
}

const CANDIDATE_COLUMNS = 'id, role_id, person_id, unit_id, label, position, is_primary, valid_from, valid_to'

export const loadPublicPools = createServerFn({ method: 'GET' })
  .validator((input: { boardId: BoardId }) => ({ boardId: input.boardId }))
  .handler(async ({ data: { boardId } }) => {
    if (!isBoardId(boardId)) return []
    const supabase = createPublicClient()
    const today = seoulToday()
    const roles = (await listRoles(supabase, boardId)).filter((r) => roleActiveOn(r, today))
    const candidates = await listActiveCandidates(
      supabase,
      roles.map((r) => r.id),
      today,
    )
    return roles
      .map((role) => ({
        id: role.id,
        group: role.group_name,
        name: shortRoleName(role),
        names: candidates.filter((c) => c.role_id === role.id).map(candidateName),
      }))
      .filter((role) => role.names.length > 0)
  })

export const addCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const roleId = String(formData.get('role_id') ?? '')
    const kind = String(formData.get('kind') ?? '')
    const value = String(formData.get('value') ?? '').trim()
    if (!roleId || !value) return { ok: false, message: '후보를 골라 주세요.' }
    const { supabase } = await requireRoleEditor(roleId)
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
      ref = { label: value.slice(0, 30) }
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
    const { data: added, error } = await supabase
      .from('duty_role_candidates')
      .insert({ role_id: roleId, ...ref, position: (last?.position ?? -1) + 1, valid_from: seoulToday() })
      .select('id')
      .single()
    return error
      ? { ok: false, message: '추가하지 못했어요.' }
      : { ok: true, message: `${name} 추가`, undoData: added.id }
  })

export const endCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const id = String(formData.get('id') ?? '')
    const today = seoulToday()
    const { data: row, error: readError } = await createClient()
      .from('duty_role_candidates')
      .select(`${CANDIDATE_COLUMNS}, candidate_absences(id)`)
      .eq('id', id)
      .maybeSingle()
    if (readError) return { ok: false, message: '빼지 못했어요.' }
    if (!row || (row.valid_to && row.valid_to < today)) return { ok: false, message: '이미 빠져 있어요.' }
    const { supabase } = await requireRoleEditor(row.role_id)
    const candidates = supabase.from('duty_role_candidates')
    const { error } =
      row.valid_from >= today && row.candidate_absences.length === 0
        ? await candidates.delete().eq('id', id)
        : await candidates.update({ valid_to: addDays(today, -1) }).eq('id', id)
    return error
      ? { ok: false, message: '빼지 못했어요.' }
      : { ok: true, message: '뺐어요.', undoData: JSON.stringify(row) }
  })

export const restoreCandidate = createServerFn({ method: 'POST' })
  .validator(asFormData)
  .handler(async ({ data: formData }): Promise<SaveResult> => {
    const { id, role_id, person_id, unit_id, label, position, is_primary, valid_from, valid_to } = JSON.parse(
      String(formData.get('row')),
    )
    const { supabase } = await requireRoleEditor(role_id)
    const { error } = await supabase
      .from('duty_role_candidates')
      .upsert({ id, role_id, person_id, unit_id, label, position, is_primary, valid_from, valid_to })
    return error ? { ok: false, message: '되돌리지 못했어요.' } : { ok: true, message: '되돌렸어요.' }
  })

export const reorderCandidates = createServerFn({ method: 'POST' })
  .validator((input: { roleId: string; ids: string[] }) => ({
    roleId: String(input.roleId),
    ids: Array.isArray(input.ids) ? input.ids.map(String) : [],
  }))
  .handler(async ({ data: { roleId, ids } }) => {
    const { supabase } = await requireRoleEditor(roleId)
    const { data } = await supabase
      .from('duty_role_candidates')
      .select('id')
      .eq('role_id', roleId)
      .or(`valid_to.is.null,valid_to.gte.${seoulToday()}`)
      .order('position')
    const order = reorderIds(
      (data ?? []).map((c) => c.id as string),
      ids,
    )
    const results = await Promise.all(
      order.map((id, i) => supabase.from('duty_role_candidates').update({ position: i }).eq('id', id)),
    )
    if (results.some((r) => r.error)) throw new Error('순서를 저장하지 못했어요.')
  })
