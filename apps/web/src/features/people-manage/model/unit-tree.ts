export type TreeUnit = { id: string; kind: string; parent_id: string | null }

export function unitTree<T extends TreeUnit>(units: T[]) {
  const departments = new Set(units.filter((u) => u.kind === 'department').map((u) => u.id))
  const children = new Map<string, T[]>()
  const roots: T[] = []
  for (const unit of units) {
    if (unit.parent_id && departments.has(unit.parent_id)) {
      const list = children.get(unit.parent_id) ?? []
      list.push(unit)
      children.set(unit.parent_id, list)
    } else roots.push(unit)
  }
  const rank = (u: T) => (u.kind === 'department' ? 0 : u.kind === 'team' ? 1 : 2)
  return roots
    .map((unit, index) => ({ unit, index }))
    .sort((a, b) => rank(a.unit) - rank(b.unit) || a.index - b.index)
    .flatMap(({ unit }) => [
      { unit, depth: 0 },
      ...(children.get(unit.id) ?? []).map((child) => ({ unit: child, depth: 1 })),
    ])
}
