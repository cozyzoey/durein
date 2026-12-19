import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listAssignments, listDates, listRoles } from '@/entities/duty/api/queries'
import { buildColumns, SPECIAL_DAY_GROUP } from '@/entities/duty/model/grid'
import type { BoardId, DutyRole } from '@/entities/duty/model/types'
import {
  type CarryIn,
  type Calendar,
  type FixedCell,
  type Ref,
  refKey,
  type Roster,
  rotationPointer,
  type RuleSpec,
} from '@/entities/rule-spec/model/schema'
import { addDays } from '@/shared/lib/dates'

import { cellRef, findIssues } from '../model/roster-check'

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

const HELD_SOURCES = new Set(['manual', 'swap', 'ai', 'revert'])

export function poolOf(rule: RuleSpec['roles'][number], roster: Roster) {
  return rule.pool.kind === 'explicit' ? rule.pool.refs : (roster.candidates[rule.roleId] ?? [])
}

export function autoRules(spec: RuleSpec) {
  return spec.roles.filter((r) => r.method !== 'manual')
}

function namesMap(pool: Ref[], roster: Roster) {
  const map = new Map<string, Ref>()
  for (const ref of pool) {
    const name = 'label' in ref ? ref.label : roster.names[refKey(ref)]
    if (name && !map.has(name)) map.set(name, ref)
  }
  return map
}

export async function buildInputs(
  supabase: SupabaseClient,
  boardId: BoardId,
  spec: RuleSpec,
  from: string,
  to: string,
  today: string,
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
  const columns = buildColumns(from, to, dates, boardId === 'serving')
  const published = new Set(columns.filter((c) => c.status === 'published').map((c) => c.date))
  const [history, current, frozen, { data: changeRows }] = await Promise.all([
    listAssignments(supabase, roleIds, addDays(from, -364), addDays(from, -1)),
    listAssignments(supabase, roleIds, from, to),
    today < from ? listAssignments(supabase, roleIds, today, addDays(from, -1)) : Promise.resolve([]),
    supabase
      .from('assignment_changes')
      .select('role_id, date, source, new_value')
      .eq('board_id', boardId)
      .gte('date', from)
      .lte('date', to)
      .order('id'),
  ])

  const carryIn: CarryIn = { rotation: {}, lastDate: {}, counts: {} }
  const fixed: Record<string, FixedCell> = {}
  const pools = new Map<string, Ref[]>()
  for (const rule of autoRules(spec)) {
    const pool = poolOf(rule, roster)
    pools.set(rule.roleId, pool)
    const byName = namesMap(pool, roster)
    const keys: string[] = []
    const counts = (carryIn.counts[rule.roleId] ??= {})
    const last = (carryIn.lastDate[rule.roleId] ??= {})
    for (const cell of history.filter((a) => a.role_id === rule.roleId)) {
      const ref = cellRef(cell, byName)
      if (!ref) continue
      const key = refKey(ref)
      keys.push(key)
      last[key] = cell.date
      counts[key] = (counts[key] ?? 0) + 1
    }
    const pointer = rotationPointer(pool.map(refKey), keys)
    if (pointer !== undefined) carryIn.rotation[rule.roleId] = pointer
    const known = pool.map(refKey).filter((key) => counts[key] !== undefined)
    if (known.length) {
      const floor = Math.min(...known.map((key) => counts[key]))
      for (const ref of pool) counts[refKey(ref)] ??= floor
    }
    for (const cell of current.filter((a) => a.role_id === rule.roleId && published.has(a.date))) {
      fixed[`${cell.role_id}|${cell.date}`] = { value: cell.value, ref: cellRef(cell, byName) ?? undefined }
    }
  }

  const lastChange = new Map<string, { source: string; value: string }>()
  for (const row of (changeRows ?? []) as {
    role_id: string
    date: string
    source: string
    new_value: string | null
  }[]) {
    lastChange.set(`${row.role_id}|${row.date}`, { source: row.source, value: row.new_value ?? '' })
  }
  const currentByKey = new Map(current.map((a) => [`${a.role_id}|${a.date}`, a]))
  for (const [key, change] of lastChange) {
    if (!HELD_SOURCES.has(change.source) || fixed[key]) continue
    const [roleId] = key.split('|')
    if (!pools.has(roleId)) continue
    const cell = currentByKey.get(key)
    fixed[key] = {
      value: cell?.value ?? '',
      ref: cell ? (cellRef(cell, namesMap(pools.get(roleId)!, roster)) ?? undefined) : undefined,
    }
  }

  const calendar: Calendar = {
    dates: columns.map((c) => c.date),
    skip: dates.filter((d) => d.skip).map((d) => d.date),
    fixed,
    only: boardId === 'serving' ? specialDayRoles(columns, roles) : undefined,
    offsets: Object.fromEntries(roles.map((r) => [r.id, r.day_offset])),
  }
  const issues = findIssues(frozen, pools, roster.names)
  return { roles, roster, calendar, carryIn, columns, published: [...published], current, issues }
}

function specialDayRoles(columns: { date: string; special: boolean }[], roles: DutyRole[]) {
  const roleIds = roles.filter((r) => r.group_name === SPECIAL_DAY_GROUP).map((r) => r.id)
  return Object.fromEntries(columns.filter((c) => c.special).map((c) => [c.date, roleIds]))
}
