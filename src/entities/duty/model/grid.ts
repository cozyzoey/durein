import { addDays, sundaysBetween, weekday } from '@/shared/lib/dates'

import { cellKey, type DutyAssignment, type DutyDate, type DutyRole, roleActiveOn } from './types'

export type GridColumn = { date: string; status: 'draft' | 'published'; label: string | null; special: boolean }

export type GridGroup = { name: string; roles: DutyRole[]; dayOffset: number }

export function buildColumns(from: string, to: string, dates: DutyDate[]): GridColumn[] {
  const byDate = new Map(dates.map((d) => [d.date, d]))
  const all = new Set([...sundaysBetween(from, to), ...dates.filter((d) => !d.skip).map((d) => d.date)])
  return [...all]
    .sort()
    .filter((date) => !byDate.get(date)?.skip)
    .map((date) => {
      const meta = byDate.get(date)
      return {
        date,
        status: meta?.status ?? 'draft',
        label: meta?.label ?? null,
        special: weekday(date) !== 0,
      }
    })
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
