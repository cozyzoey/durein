export type CandidateRow = {
  id: string
  role_id: string
  person_id: string | null
  unit_id: string | null
  label: string | null
  position: number
  people: { name: string } | null
  units: { unit_names: { name: string; valid_from: string }[] } | null
}

export function latestName(names: { name: string; valid_from: string }[]) {
  return [...names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]?.name ?? '?'
}

export function candidateName(c: CandidateRow) {
  if (c.people) return c.people.name
  if (c.units) return latestName(c.units.unit_names)
  return c.label ?? '?'
}

export function reorderIds(current: string[], ordered: string[]) {
  const wanted = ordered.filter((id) => current.includes(id))
  return [...wanted, ...current.filter((id) => !wanted.includes(id))]
}
