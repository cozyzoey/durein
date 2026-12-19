import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import type { BoardId } from '@/entities/duty/model/types'
import { type Ref, refKey, type Roster } from '@/entities/rule-spec/model/schema'

type CandidateRow = {
  id: string
  role_id: string
  person_id: string | null
  unit_id: string | null
  label: string | null
  position: number
  valid_from: string
  valid_to: string | null
  people: { name: string } | null
  units: { unit_names: { name: string; valid_from: string }[] } | null
  candidate_absences: { date_from: string; date_to: string }[]
}

export async function loadRoster(supabase: SupabaseClient, boardId: BoardId, from: string, to = from) {
  const roles = await listRoles(supabase, boardId)
  const roleIds = roles.map((r) => r.id)
  const { data } = await supabase
    .from('duty_role_candidates')
    .select(
      'id, role_id, person_id, unit_id, label, position, valid_from, valid_to, people(name), units(unit_names(name, valid_from)), candidate_absences(date_from, date_to)',
    )
    .in('role_id', roleIds)
    .lte('valid_from', to)
    .or(`valid_to.is.null,valid_to.gte.${from}`)
    .order('position')
  const rows = (data ?? []) as unknown as CandidateRow[]

  const roster: Roster = { candidates: {}, names: {}, absences: [] }
  const spans: { roleId: string; key: string; from: string; to: string | null }[] = []
  for (const row of rows) {
    const ref: Ref = row.person_id
      ? { person: row.person_id }
      : row.unit_id
        ? { unit: row.unit_id }
        : { label: row.label ?? '' }
    const key = refKey(ref)
    ;(roster.candidates[row.role_id] ??= []).push(ref)
    spans.push({ roleId: row.role_id, key, from: row.valid_from, to: row.valid_to })
    if (row.people) roster.names[key] = row.people.name
    if (row.units) {
      const names = [...row.units.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
      roster.names[key] = (names.find((n) => n.valid_from <= from) ?? names.at(-1))?.name ?? '?'
    }
    for (const absence of row.candidate_absences)
      roster.absences.push({ key, from: absence.date_from, to: absence.date_to })
  }
  return { roles, roster, spans }
}
