import type { SupabaseClient } from '@supabase/supabase-js'

import { addDays, sundayOnOrBefore } from '@/shared/lib/dates'

import { assignedColumns, buildColumns } from '../model/grid'
import { type BoardId, cellKey } from '../model/types'
import { listAssignments, listCandidateNames, listChangedCells, listDates, listRoles } from './queries'

export function boardRange(today: string, weeksAhead: number) {
  const start = sundayOnOrBefore(today)
  return { from: addDays(start, -52 * 7), to: addDays(start, weeksAhead * 7) }
}

export async function loadBoard(supabase: SupabaseClient, board: BoardId, today: string, mode: 'read' | 'edit') {
  const range = boardRange(today, mode === 'read' ? 52 : 26)
  const roles = await listRoles(supabase, board)
  const roleIds = roles.map((r) => r.id)
  const [dates, assignments, changed, candidates] = await Promise.all([
    listDates(supabase, board, range.from, range.to),
    listAssignments(supabase, roleIds, range.from, range.to),
    listChangedCells(supabase, board, range.from, range.to),
    mode === 'edit' ? listCandidateNames(supabase, roleIds, today) : Promise.resolve([]),
  ])
  const suggestions: Record<string, string[]> = {}
  for (const c of candidates) {
    const name = c.people?.name ?? c.label
    if (name) (suggestions[c.role_id] ??= []).push(name)
  }
  const all = buildColumns(range.from, range.to, dates, board === 'serving')
  const columns = mode === 'read' ? assignedColumns(all, assignments) : all
  return {
    boardId: board,
    roles,
    columns,
    assignments,
    changedKeys: changed.map((c) => cellKey(c.role_id, c.date)),
    suggestions,
    today,
    from: columns[0]?.date ?? range.from,
    to: columns.at(-1)?.date ?? range.to,
  }
}
