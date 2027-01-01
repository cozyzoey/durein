import type { BoardId, DutyAssignment, DutyRole } from '@/entities/duty/model/types'
import { createClient } from '@durein/platform/supabase/client'

export type CellItem = Pick<DutyAssignment, 'role_id' | 'date' | 'value'> &
  Partial<Pick<DutyAssignment, 'person_ids' | 'unit_id' | 'original_unit_id' | 'out_of_pool'>>

export async function setCells(items: CellItem[], source = 'manual', reason?: string) {
  const { data, error } = await createClient().rpc('set_assignments', {
    p_items: items,
    p_source: source,
    p_reason: reason ?? null,
  })
  if (error) throw error
  return data as string
}

export type CellBefore = CellItem & Pick<DutyAssignment, 'actual_date'>

export async function readCells(cells: Pick<DutyAssignment, 'role_id' | 'date'>[]): Promise<CellBefore[]> {
  const { data, error } = await createClient()
    .from('duty_assignments')
    .select('role_id, date, value, person_ids, unit_id, original_unit_id, out_of_pool, actual_date')
    .in('role_id', [...new Set(cells.map((cell) => cell.role_id))])
    .in(
      'date',
      cells.map((cell) => cell.date),
    )
  if (error) throw error
  return cells.map(
    ({ role_id, date }) =>
      data.find((row) => row.role_id === role_id && row.date === date) ?? {
        role_id,
        date,
        value: '',
        actual_date: null,
      },
  )
}

export async function undoCells(changeSet: string, saved: CellItem[], before: CellBefore[]) {
  const { data, error } = await createClient().rpc('undo_assignments', {
    p_change_set: changeSet,
    p_saved: saved,
    p_before: before,
  })
  if (error) throw error
  return data !== null
}

const DATES_CHANGED = 'PT409'

type PublishResult = { kind: 'published'; publishedAt: string } | { kind: 'changed' | 'unknown' }

export async function publishFilledDates(
  boardId: BoardId,
  dates: string[],
  { from, to }: { from: string; to: string },
): Promise<PublishResult> {
  const { data, error } = await createClient().rpc('publish_filled_dates', {
    p_board_id: boardId,
    p_dates: dates,
    p_from: from,
    p_to: to,
  })
  if (!error) return { kind: 'published', publishedAt: data }
  if (error.code === DATES_CHANGED) return { kind: 'changed' }
  if (!error.code) return { kind: 'unknown' }
  throw error
}

export async function undoPublish(boardId: BoardId, dates: string[], publishedAt: string) {
  const { data, error } = await createClient()
    .from('duty_dates')
    .update({ status: 'draft', published_at: null })
    .eq('board_id', boardId)
    .in('date', dates)
    .eq('status', 'published')
    .eq('published_at', publishedAt)
    .select('date')
  if (error && !error.code) return 'unknown'
  if (error) throw error
  return data.length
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
