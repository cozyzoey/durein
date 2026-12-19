import type { SupabaseClient } from '@supabase/supabase-js'

import { addDays, sundayOnOrBefore } from '@/shared/lib/dates'

import { buildColumns } from '../model/grid'
import { defaultPeriod, isPeriod, type Period, periodRange } from '../model/period'
import { type BoardId, cellKey } from '../model/types'
import { listAssignments, listCandidateNames, listChangedCells, listDates, listRoles } from './queries'

export type BoardSearch = { year?: number; period?: Period }

export function parseBoardSearch(search: Record<string, unknown>): BoardSearch {
  const year = Number(search.year)
  return {
    year: Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined,
    period: isPeriod(search.period) ? search.period : undefined,
  }
}

export function rollingRange(today: string) {
  const start = sundayOnOrBefore(today)
  return { from: addDays(start, -12 * 7), to: addDays(start, 26 * 7) }
}

export async function loadBoard(
  supabase: SupabaseClient,
  board: BoardId,
  search: BoardSearch | 'rolling',
  today: string,
  withCandidates: boolean,
) {
  const fallback = defaultPeriod(today)
  const year = (search !== 'rolling' && search.year) || fallback.year
  const period = (search !== 'rolling' && search.period) || fallback.period
  const { from, to } = search === 'rolling' ? rollingRange(today) : periodRange(year, period)
  const roles = await listRoles(supabase, board)
  const roleIds = roles.map((r) => r.id)
  const [dates, assignments, changed, candidates] = await Promise.all([
    listDates(supabase, board, from, to),
    listAssignments(supabase, roleIds, from, to),
    listChangedCells(supabase, board, from, to),
    withCandidates ? listCandidateNames(supabase, roleIds, today) : Promise.resolve([]),
  ])
  const suggestions: Record<string, string[]> = {}
  for (const c of candidates) {
    const name = c.people?.name ?? c.label
    if (name) (suggestions[c.role_id] ??= []).push(name)
  }
  return {
    boardId: board,
    roles,
    columns: buildColumns(from, to, dates, board === 'serving'),
    assignments,
    changedKeys: changed.map((c) => cellKey(c.role_id, c.date)),
    suggestions,
    today,
    year,
    period,
    from,
    to,
  }
}
