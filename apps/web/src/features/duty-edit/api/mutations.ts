import { listAssignments, listDates } from '@/entities/duty/api/queries'
import type { BoardId, DutyRole } from '@/entities/duty/model/types'
import { createClient } from '@durein/platform/supabase/client'

export type CellItem = { role_id: string; date: string; value: string }

export async function setCells(items: CellItem[], source = 'manual', reason?: string) {
  const { data, error } = await createClient().rpc('set_assignments', {
    p_items: items,
    p_source: source,
    p_reason: reason ?? null,
  })
  if (error) throw error
  return data as string
}

async function filledDates(roleIds: string[], dates: string[]) {
  const assignments = await listAssignments(createClient(), roleIds, dates[0], dates[dates.length - 1])
  return new Set(assignments.filter((a) => a.value && roleIds.includes(a.role_id)).map((a) => a.date))
}

async function closedDates(boardId: BoardId, dates: string[]) {
  const rows = await listDates(createClient(), boardId, dates[0], dates[dates.length - 1])
  return new Set(rows.filter((d) => d.status === 'published' || d.skip).map((d) => d.date))
}

export async function publishFilledDates(boardId: BoardId, roleIds: string[], dates: string[]) {
  const [filled, closed] = await Promise.all([filledDates(roleIds, dates), closedDates(boardId, dates)])
  if (dates.some((date) => !filled.has(date) || closed.has(date))) return false
  await setDatesStatus(boardId, dates, 'published')
  const stillFilled = await filledDates(roleIds, dates).catch(() => filled)
  if (dates.every((date) => stillFilled.has(date))) return true
  await setDatesStatus(boardId, dates, 'draft')
  return false
}

export async function setDatesStatus(boardId: BoardId, dates: string[], status: 'draft' | 'published') {
  const { error } = await createClient().rpc('set_duty_dates_status', {
    p_board_id: boardId,
    p_dates: dates,
    p_status: status,
  })
  if (error) throw error
}

export async function upsertDate(boardId: BoardId, date: string, patch: { label?: string | null; skip?: boolean }) {
  const { error } = await createClient()
    .from('duty_dates')
    .upsert({ board_id: boardId, date, ...patch }, { onConflict: 'board_id,date' })
  if (error) throw error
}

export async function revertChange(changeId: number) {
  const { error } = await createClient().rpc('revert_assignment_change', { p_change_id: changeId })
  if (error) throw error
}

export async function saveRole(role: Partial<DutyRole> & { board_id: BoardId; name: string }) {
  const supabase = createClient()
  const { id, ...rest } = role
  const query = id ? supabase.from('duty_roles').update(rest).eq('id', id) : supabase.from('duty_roles').insert(rest)
  const { error } = await query
  if (error) throw error
}

export async function reorderRoles(ordered: { id: string; sort: number }[]) {
  const supabase = createClient()
  const results = await Promise.all(
    ordered.map(({ id, sort }) => supabase.from('duty_roles').update({ sort }).eq('id', id)),
  )
  const failed = results.find((r) => r.error)
  if (failed?.error) throw failed.error
}

export async function deleteRole(id: string) {
  const { error } = await createClient().from('duty_roles').delete().eq('id', id)
  if (error) throw error
}
