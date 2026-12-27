import { addDays } from '@durein/platform/dates'

export type DraftCell = { date: string; roleId: string; value: string }
export type CheckIssue = DraftCell & { message: string }
export type CheckRole = { id: string; group: string; dayOffset: number; candidates: string[] }
export type CheckContext = {
  roles: CheckRole[]
  dates: string[]
  keep: Set<string>
  absences: { name: string; from: string; to: string }[]
}

export function cellKey(cell: Pick<DraftCell, 'roleId' | 'date'>) {
  return `${cell.roleId}|${cell.date}`
}

export function checkCells(input: DraftCell[], ctx: CheckContext) {
  const roles = new Map(ctx.roles.map((r) => [r.id, r]))
  const dates = new Set(ctx.dates)
  const seen = new Set<string>()
  const cells: DraftCell[] = []
  const issues: CheckIssue[] = []

  for (const raw of input) {
    const cell = { ...raw, value: raw.value.trim() }
    const role = roles.get(cell.roleId)
    const key = cellKey(cell)
    if (!cell.value || ctx.keep.has(key)) continue
    if (!role || !dates.has(cell.date)) {
      issues.push({ ...cell, message: '표에 없는 역할이나 날짜예요' })
      continue
    }
    if (seen.has(key)) {
      issues.push({ ...cell, message: '같은 칸을 두 번 채웠어요' })
      continue
    }
    seen.add(key)
    cells.push(cell)
    if (role.candidates.length > 0 && !role.candidates.includes(cell.value)) {
      issues.push({ ...cell, message: `${cell.value}은(는) 담당자 목록에 없어요` })
    }
    const actual = addDays(cell.date, role.dayOffset)
    if (ctx.absences.some((a) => a.name === cell.value && a.from <= actual && actual <= a.to)) {
      issues.push({ ...cell, message: `${cell.value}은(는) 이날 부재예요` })
    }
  }

  const byService = new Map<string, DraftCell[]>()
  for (const cell of cells) {
    const role = roles.get(cell.roleId)!
    if (role.candidates.length === 0) continue
    const service = `${cell.date}|${role.group}`
    byService.set(service, [...(byService.get(service) ?? []), cell])
  }
  for (const group of byService.values()) {
    const counts = new Map<string, number>()
    for (const cell of group) counts.set(cell.value, (counts.get(cell.value) ?? 0) + 1)
    for (const cell of group) {
      if ((counts.get(cell.value) ?? 0) > 1)
        issues.push({ ...cell, message: `${cell.value}이(가) 같은 예배에서 두 역할을 맡았어요` })
    }
  }

  return { cells, issues }
}
