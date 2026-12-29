import type { Member } from './member'

export type MemberOrder = { waiting: string[]; accounts: string[] }

const newestFirst = (a: Member, b: Member) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
const byName = (a: Member, b: Member) =>
  Number(!a.display_name) - Number(!b.display_name) ||
  a.display_name.localeCompare(b.display_name, 'ko', { numeric: true }) ||
  newestFirst(a, b)

const ids = (members: Member[]) => members.map((member) => member.id)

export function firstOrder(members: Member[]): MemberOrder {
  return {
    waiting: ids(members.filter((member) => member.role === 'pending').sort(newestFirst)),
    accounts: ids(members.filter((member) => member.role !== 'pending').sort(byName)),
  }
}

export function keepOrder(order: MemberOrder, members: Member[]): MemberOrder {
  const placed = new Set([...order.waiting, ...order.accounts])
  const present = new Set(ids(members))
  const added = firstOrder(members.filter((member) => !placed.has(member.id)))
  const removed = [...placed].some((id) => !present.has(id))
  if (!removed && added.waiting.length + added.accounts.length === 0) return order
  return {
    waiting: [...added.waiting, ...order.waiting.filter((id) => present.has(id))],
    accounts: [...order.accounts.filter((id) => present.has(id)), ...added.accounts],
  }
}

export function findMembers(members: Member[], query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return null
  return new Set(ids(members.filter((m) => `${m.display_name}\n${m.email}`.toLowerCase().includes(term))))
}
