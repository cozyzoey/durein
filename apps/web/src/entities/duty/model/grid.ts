import { addDays, sundaysBetween, weekday } from '@durein/platform/dates'

import { cellKey, type DutyAssignment, type DutyDate, type DutyRole, roleActiveOn } from './types'

export type GridColumn = { date: string; status: 'draft' | 'published'; label: string | null; special: boolean }

export type GridGroup = { name: string; roles: DutyRole[]; dayOffset: number }

export const SPECIAL_DAY_GROUP = '낮예배'

const HOLIDAYS = [
  { day: '12-25', label: '성탄예배' },
  { day: '12-31', label: '송구영신예배' },
]

export function holidaysBetween(from: string, to: string) {
  const result = new Map<string, string>()
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    for (const { day, label } of HOLIDAYS) {
      const date = `${year}-${day}`
      if (from <= date && date <= to) result.set(date, label)
    }
  }
  return result
}

export function buildColumns(from: string, to: string, dates: DutyDate[], withHolidays = false): GridColumn[] {
  const byDate = new Map(dates.map((d) => [d.date, d]))
  const holidays = withHolidays ? holidaysBetween(from, to) : new Map<string, string>()
  const all = new Set([
    ...sundaysBetween(from, to),
    ...holidays.keys(),
    ...dates.filter((d) => !d.skip).map((d) => d.date),
  ])
  return [...all]
    .sort()
    .filter((date) => !byDate.get(date)?.skip)
    .map((date) => {
      const meta = byDate.get(date)
      return {
        date,
        status: meta?.status ?? 'draft',
        label: meta?.label ?? holidays.get(date) ?? null,
        special: weekday(date) !== 0,
      }
    })
}

export type HiddenDate = Pick<DutyDate, 'date' | 'label'>

export function hiddenDates(dates: DutyDate[]): HiddenDate[] {
  return dates.filter((d) => d.skip).map(({ date, label }) => ({ date, label }))
}

export function assignedDates(assignments: Pick<DutyAssignment, 'date' | 'value'>[]) {
  return assignments.filter((a) => a.value).map((a) => a.date)
}

export function lastDate(dates: string[]) {
  return dates.reduce((a, b) => (a > b ? a : b))
}

export function assignedColumns(columns: GridColumn[], assignments: Pick<DutyAssignment, 'date' | 'value'>[]) {
  const dates = assignedDates(assignments)
  if (dates.length === 0) return []
  const first = dates.reduce((a, b) => (a < b ? a : b))
  const last = lastDate(dates)
  return columns.filter((c) => c.date >= first && c.date <= last)
}

export function buildGroups(roles: DutyRole[], from: string, to: string): GridGroup[] {
  const visible = roles
    .filter((r) => r.scheduled && (roleActiveOn(r, from) || roleActiveOn(r, to) || (r.valid_from ?? '') >= from))
    .sort((a, b) => a.sort - b.sort)
  const groups: GridGroup[] = []
  for (const role of visible) {
    const last = groups.at(-1)
    if (last && last.name === role.group_name) last.roles.push(role)
    else groups.push({ name: role.group_name, roles: [role], dayOffset: role.day_offset })
  }
  return groups
}

export function shortRoleName(role: Pick<DutyRole, 'name' | 'group_name'>) {
  const group = role.group_name.trim()
  if (!group || !role.name.startsWith(group)) return role.name
  return role.name.slice(group.length).trim() || role.name
}

export function valueMap(assignments: DutyAssignment[]) {
  return new Map(assignments.map((a) => [cellKey(a.role_id, a.date), a]))
}

export function actualDate(role: Pick<DutyRole, 'day_offset'>, column: string, assignment?: DutyAssignment) {
  return assignment?.actual_date ?? addDays(column, role.day_offset)
}

export function matchesQuery(value: string, query: string) {
  const q = query.trim()
  return q.length > 0 && value.includes(q)
}

export type UnitMembership = { unit_id: string; valid_from: string; valid_to: string | null }

export function isMineCell(
  assignment: Pick<DutyAssignment, 'value' | 'unit_id'> | undefined,
  date: string,
  name: string,
  units: UnitMembership[],
) {
  if (!assignment) return false
  if (matchesQuery(assignment.value, name)) return true
  return units.some(
    (u) => u.unit_id === assignment.unit_id && u.valid_from <= date && (!u.valid_to || u.valid_to >= date),
  )
}

export function filterMine(
  groups: GridGroup[],
  columns: GridColumn[],
  isMine: (roleId: string, date: string) => boolean,
) {
  const mineColumns = columns.filter((c) => groups.some((g) => g.roles.some((r) => isMine(r.id, c.date))))
  const mineGroups = groups.flatMap((group) => {
    const roles = group.roles.filter((r) => mineColumns.some((c) => isMine(r.id, c.date)))
    if (roles.length === 0) return []
    return [{ ...group, roles }]
  })
  return { groups: mineGroups, columns: mineColumns }
}

export function toCsv(groups: GridGroup[], columns: GridColumn[], values: Map<string, DutyAssignment>) {
  const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const lines = [['구분', '역할', ...columns.map((c) => c.date)].map(escape).join(',')]
  for (const group of groups) {
    for (const role of group.roles) {
      lines.push(
        [group.name, role.name, ...columns.map((c) => values.get(cellKey(role.id, c.date))?.value ?? '')]
          .map(escape)
          .join(','),
      )
    }
  }
  return `\uFEFF${lines.join('\n')}`
}
