import type { DutyRole } from '@/entities/duty/model/types'

export type RoleBlock = { name: string; roles: DutyRole[] }

export type RoleMove = { block: number; role?: number; delta: -1 | 1 }

function swapped<T>(items: T[], index: number, delta: number) {
  const next = [...items]
  ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
  return next
}

export function canMove(blocks: RoleBlock[], { block, role, delta }: RoleMove) {
  const [index, length] = role === undefined ? [block, blocks.length] : [role, blocks[block].roles.length]
  return index + delta >= 0 && index + delta < length
}

export function moveInBlocks(blocks: RoleBlock[], { block, role, delta }: RoleMove) {
  if (role === undefined) return swapped(blocks, block, delta)
  return blocks.map((item, index) => (index === block ? { ...item, roles: swapped(item.roles, role, delta) } : item))
}

export function roleSorts(roles: DutyRole[], blocks: RoleBlock[]) {
  const shown = blocks.flatMap((block) => block.roles)
  const shownIds = new Set(shown.map((role) => role.id))
  const ordered = [...roles].sort((a, b) => a.sort - b.sort)
  let next = 0
  return ordered
    .map((role) => (shownIds.has(role.id) ? shown[next++] : role))
    .map((role, index) => ({ id: role.id, sort: (index + 1) * 10 }))
}
