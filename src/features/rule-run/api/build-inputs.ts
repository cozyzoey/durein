import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listAssignments, listDates, listRoles } from '@/entities/duty/api/queries'
import { buildColumns } from '@/entities/duty/model/grid'
import type { BoardId } from '@/entities/duty/model/types'
import {
  type CarryIn,
  type Calendar,
  type Ref,
  refKey,
  type Roster,
  type RuleSpec,
} from '@/entities/rule-spec/model/schema'
import { addDays } from '@/shared/lib/dates'

type CandidateRow = {
  id: string
  role_id: string
  person_id: string | null
  unit_id: string | null
  label: string | null
  position: number
  people: { name: string } | null
  units: { unit_names: { name: string; valid_from: string }[] } | null
  candidate_absences: { date_from: string; date_to: string }[]
}

export async function loadRoster(supabase: SupabaseClient, boardId: BoardId, from: string) {
  const roles = await listRoles(supabase, boardId)
  const roleIds = roles.map((r) => r.id)
  const { data } = await supabase
    .from('duty_role_candidates')
    .select(
      'id, role_id, person_id, unit_id, label, position, people(name), units(unit_names(name, valid_from)), candidate_absences(date_from, date_to)',
    )
    .in('role_id', roleIds)
    .lte('valid_from', from)
    .or(`valid_to.is.null,valid_to.gte.${from}`)
    .order('position')
  const rows = (data ?? []) as unknown as CandidateRow[]

  const roster: Roster = { candidates: {}, names: {}, absences: [] }
  for (const row of rows) {
    const ref: Ref = row.person_id
      ? { person: row.person_id }
      : row.unit_id
        ? { unit: row.unit_id }
        : { label: row.label ?? '' }
    const key = refKey(ref)
    ;(roster.candidates[row.role_id] ??= []).push(ref)
    if (row.people) roster.names[key] = row.people.name
    if (row.units) {
      const names = [...row.units.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
      roster.names[key] = (names.find((n) => n.valid_from <= from) ?? names.at(-1))?.name ?? '?'
    }
    for (const absence of row.candidate_absences)
      roster.absences.push({ key, from: absence.date_from, to: absence.date_to })
  }
  return { roles, roster }
}

export async function buildInputs(
  supabase: SupabaseClient,
  boardId: BoardId,
  spec: RuleSpec,
  from: string,
  to: string,
) {
  const { roles, roster } = await loadRoster(supabase, boardId, from)
  const roleIds = roles.map((r) => r.id)
  for (const rule of spec.roles) {
    if (rule.pool.kind !== 'explicit') continue
    for (const ref of rule.pool.refs) {
      if ('label' in ref) continue
      const key = refKey(ref)
      if (roster.names[key]) continue
      if ('person' in ref) {
        const { data: person } = await supabase.from('people').select('name').eq('id', ref.person).maybeSingle()
        if (person) roster.names[key] = person.name
      }
    }
  }

  const dates = await listDates(supabase, boardId, from, to)
  const columns = buildColumns(from, to, dates)
  const calendar: Calendar = { dates: columns.map((c) => c.date), skip: dates.filter((d) => d.skip).map((d) => d.date) }
  const published = new Set(columns.filter((c) => c.status === 'published').map((c) => c.date))

  const history = await listAssignments(supabase, roleIds, addDays(from, -364), addDays(from, -1))
  const carryIn: CarryIn = { rotation: {}, lastDate: {}, counts: {} }
  for (const rule of spec.roles) {
    const pool = rule.pool.kind === 'explicit' ? rule.pool.refs : (roster.candidates[rule.roleId] ?? [])
    const byName = new Map(
      pool.map((ref, index) => [('label' in ref ? ref.label : roster.names[refKey(ref)]) ?? '', { ref, index }]),
    )
    const past = history.filter((a) => a.role_id === rule.roleId).sort((a, b) => a.date.localeCompare(b.date))
    for (const assignment of past) {
      const hit = byName.get(assignment.value)
      if (!hit) continue
      const key = refKey(hit.ref)
      ;(carryIn.lastDate[rule.roleId] ??= {})[key] = assignment.date
      const counts = (carryIn.counts[rule.roleId] ??= {})
      counts[key] = (counts[key] ?? 0) + 1
      if (pool.length) carryIn.rotation[rule.roleId] = (hit.index + 1) % pool.length
    }
  }

  const current = await listAssignments(supabase, roleIds, from, to)
  return { roles, roster, calendar, carryIn, columns, published: [...published], current }
}
