export type Ref = { person: string } | { unit: string } | { label: string }

export function refKey(ref: Ref) {
  if ('person' in ref) return `p:${ref.person}`
  if ('unit' in ref) return `u:${ref.unit}`
  return `l:${ref.label}`
}

export type Roster = {
  candidates: Record<string, Ref[]>
  names: Record<string, string>
  absences: { key: string; from: string; to: string }[]
}
