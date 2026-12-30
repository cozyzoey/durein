export type UnitKind = 'team' | 'department' | 'group'

export const KIND_LABELS: Record<UnitKind, string> = { team: '팀', department: '부서', group: '묶음' }

const KIND_ORDER: UnitKind[] = ['department', 'team', 'group']

export type UnitName = { name: string; valid_from: string }

export function leaderLabel(kind: UnitKind) {
  return kind === 'department' ? '부서장' : '팀장'
}

export function nameOn<T extends UnitName>(names: T[], on: string) {
  const sorted = [...names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
  return sorted.find((n) => n.valid_from <= on) ?? sorted.at(-1)
}

export function currentName(names: UnitName[], on: string) {
  return nameOn(names, on)?.name ?? '이름 없음'
}

export function activeOn({ valid_from, valid_to }: { valid_from: string; valid_to: string | null }, on: string) {
  return valid_from <= on && (!valid_to || valid_to >= on)
}

export function byKindAndName(a: { kind: UnitKind; name: string }, b: { kind: UnitKind; name: string }) {
  return (
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, 'ko', { numeric: true })
  )
}
