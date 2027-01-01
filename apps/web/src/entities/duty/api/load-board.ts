import type { SupabaseClient } from '@supabase/supabase-js'

import { addDays, sundayOnOrBefore } from '@durein/platform/dates'

import { assignedColumns, assignedDates, buildColumns, hiddenDates, lastDate } from '../model/grid'
import { type BoardId, type Candidate, cellKey } from '../model/types'
import { listAssignments, listCandidateNames, listChangedCells, listDates, listRoles } from './queries'

export function boardRange(today: string, weeksAhead: number, lookbackDays = 0) {
  return { from: addDays(today, -lookbackDays), to: addDays(sundayOnOrBefore(today), weeksAhead * 7) }
}

function candidateHint({ people, units }: { people: { title: string | null } | null; units: unknown }) {
  if (people) return people.title ?? '직분 없음'
  return units ? '팀' : '이름만'
}

function unitNameOn(names: { name: string; valid_from: string }[], on: string) {
  const sorted = [...names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
  return (sorted.find((n) => n.valid_from <= on) ?? sorted.at(-1))?.name
}

export async function loadBoard(supabase: SupabaseClient, board: BoardId, today: string, mode: 'read' | 'edit') {
  const roles = await listRoles(supabase, board)
  const range = boardRange(today, 52, Math.max(0, ...roles.map((r) => r.day_offset)))
  const roleIds = roles.map((r) => r.id)
  const [dates, assignments, changed, candidates] = await Promise.all([
    listDates(supabase, board, range.from, range.to),
    listAssignments(supabase, roleIds, range.from, range.to),
    listChangedCells(supabase, board, range.from, range.to),
    mode === 'edit' ? listCandidateNames(supabase, roleIds, today) : Promise.resolve([]),
  ])
  const known = [...dates.map((d) => d.date), ...assignedDates(assignments)]
  const to = mode === 'read' ? range.to : lastDate([boardRange(today, 26).to, ...known])
  const suggestions: Record<string, Candidate[]> = {}
  for (const c of candidates) {
    const name = c.people?.name ?? unitNameOn(c.units?.unit_names ?? [], today) ?? c.label
    if (!name) continue
    const ids = c.person_id ? { person_ids: [c.person_id] } : c.unit_id ? { unit_id: c.unit_id } : {}
    ;(suggestions[c.role_id] ??= []).push({ name, hint: candidateHint(c), ...ids })
  }
  const all = buildColumns(range.from, to, dates, board === 'serving')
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
    to: columns.at(-1)?.date ?? to,
    ...(mode === 'edit' && { hiddenDates: hiddenDates(dates) }),
  }
}
