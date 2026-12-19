import { type Ref, refKey } from '@/entities/rule-spec/model/schema'

export type CellLike = { role_id: string; date: string; value: string; person_ids: string[]; unit_id: string | null }

export type RosterIssues = {
  removed: { roleId: string; date: string; value: string }[]
  renamed: { roleId: string; date: string; value: string; name: string; ref: Ref }[]
}

export function cellRef(cell: CellLike, byName?: Map<string, Ref>): Ref | null {
  if (cell.person_ids.length === 1) return { person: cell.person_ids[0] }
  if (cell.person_ids.length === 0 && cell.unit_id) return { unit: cell.unit_id }
  if (cell.person_ids.length > 1) return null
  return byName?.get(cell.value) ?? null
}

export function findIssues(cells: CellLike[], pools: Map<string, Ref[]>, names: Record<string, string>): RosterIssues {
  const issues: RosterIssues = { removed: [], renamed: [] }
  for (const cell of cells) {
    const pool = pools.get(cell.role_id)
    if (!pool) continue
    const ref = cellRef(cell)
    if (!ref) continue
    const key = refKey(ref)
    if (!pool.some((r) => refKey(r) === key)) {
      issues.removed.push({ roleId: cell.role_id, date: cell.date, value: cell.value })
      continue
    }
    const name = names[key]
    if (name && name !== cell.value)
      issues.renamed.push({ roleId: cell.role_id, date: cell.date, value: cell.value, name, ref })
  }
  return issues
}
