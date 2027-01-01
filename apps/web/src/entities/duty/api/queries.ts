import type { SupabaseClient } from '@supabase/supabase-js'

import {
  type AssignmentChange,
  type BoardId,
  cellKey,
  type DutyAssignment,
  type DutyDate,
  type DutyRole,
} from '../model/types'

export async function listRoles(supabase: SupabaseClient, boardId: BoardId) {
  const { data, error } = await supabase
    .from('duty_roles')
    .select('id, board_id, name, group_name, day_offset, bulletin_week_offset, scheduled, sort, valid_from, valid_to')
    .eq('board_id', boardId)
    .order('sort')
  if (error) throw error
  return (data ?? []) as DutyRole[]
}

export async function listDates(supabase: SupabaseClient, boardId: BoardId, from: string, to: string) {
  const { data, error } = await supabase
    .from('duty_dates')
    .select('board_id, date, status, label, skip, published_at')
    .eq('board_id', boardId)
    .gte('date', from)
    .lte('date', to)
    .order('date')
  if (error) throw error
  return (data ?? []) as DutyDate[]
}

export async function listAssignments(supabase: SupabaseClient, roleIds: string[], from: string, to: string) {
  if (roleIds.length === 0) return []
  const out: DutyAssignment[] = []
  const page = 1000
  for (let offset = 0; ; offset += page) {
    const { data, error } = await supabase
      .from('duty_assignments')
      .select('id, role_id, date, value, person_ids, unit_id, original_unit_id, actual_date, out_of_pool, updated_at')
      .in('role_id', roleIds)
      .gte('date', from)
      .lte('date', to)
      .order('date')
      .order('id')
      .range(offset, offset + page - 1)
    if (error) throw error
    out.push(...((data ?? []) as DutyAssignment[]))
    if (!data || data.length < page) break
  }
  return out
}

export async function readValues(supabase: SupabaseClient, cells: { role_id: string; date: string }[]) {
  const { data, error } = await supabase
    .from('duty_assignments')
    .select('role_id, date, value')
    .in('role_id', [...new Set(cells.map((cell) => cell.role_id))])
    .in('date', [...new Set(cells.map((cell) => cell.date))])
  if (error) throw error
  return new Map((data ?? []).map((row) => [cellKey(row.role_id, row.date), row.value as string]))
}

export async function listChanges(
  supabase: SupabaseClient,
  options: { boardId?: BoardId; roleId?: string; date?: string; query?: string; limit?: number; before?: number },
) {
  let request = supabase
    .from('assignment_changes')
    .select(
      'id, changed_at, board_id, role_id, role_name, date, op, old_value, new_value, source, change_set_id, reason, changed_by_name, was_published',
    )
    .order('id', { ascending: false })
    .limit(options.limit ?? 100)
  if (options.boardId) request = request.eq('board_id', options.boardId)
  if (options.roleId) request = request.eq('role_id', options.roleId)
  if (options.date) request = request.eq('date', options.date)
  if (options.before) request = request.lt('id', options.before)
  if (options.query) {
    const q = options.query.replace(/[%,()]/g, '')
    request = request.or(`old_value.ilike.%${q}%,new_value.ilike.%${q}%,role_name.ilike.%${q}%`)
  }
  const { data, error } = await request
  if (error) throw error
  return (data ?? []) as AssignmentChange[]
}

export async function listChangedCells(supabase: SupabaseClient, boardId: BoardId, from: string, to: string) {
  const { data, error } = await supabase
    .from('assignment_changes')
    .select('role_id, date')
    .eq('board_id', boardId)
    .eq('was_published', true)
    .gte('date', from)
    .lte('date', to)
    .limit(5000)
  if (error) throw error
  return (data ?? []) as { role_id: string; date: string }[]
}

export async function listCandidateNames(supabase: SupabaseClient, roleIds: string[], on: string) {
  if (roleIds.length === 0) return []
  const { data, error } = await supabase
    .from('duty_role_candidates')
    .select(
      'role_id, person_id, unit_id, label, position, valid_from, valid_to, people(name), units(unit_names(name, valid_from))',
    )
    .in('role_id', roleIds)
    .lte('valid_from', on)
    .or(`valid_to.is.null,valid_to.gte.${on}`)
    .order('position')
  if (error) throw error
  return (data ?? []) as unknown as {
    role_id: string
    person_id: string | null
    unit_id: string | null
    label: string | null
    people: { name: string } | null
    units: { unit_names: { name: string; valid_from: string }[] } | null
  }[]
}
