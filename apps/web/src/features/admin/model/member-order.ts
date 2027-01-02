import type { Member } from './member'

export type MemberSection = 'waiting' | 'accounts' | 'rejected'
export type MemberOrder = Record<MemberSection, string[]>

export function sectionOf({ role }: Pick<Member, 'role'>): MemberSection {
  if (role === 'pending') return 'waiting'
  return role === 'rejected' ? 'rejected' : 'accounts'
}

const newestFirst = (a: Member, b: Member) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
const byName = (a: Member, b: Member) =>
  Number(!a.display_name) - Number(!b.display_name) ||
  a.display_name.localeCompare(b.display_name, 'ko', { numeric: true }) ||
  newestFirst(a, b)

const ids = (members: Member[]) => members.map((member) => member.id)

export function firstOrder(members: Member[]): MemberOrder {
  const inSection = (section: MemberSection) => members.filter((member) => sectionOf(member) === section)
  return {
    waiting: ids(inSection('waiting').sort(newestFirst)),
    accounts: ids(inSection('accounts').sort(byName)),
    rejected: ids(inSection('rejected').sort(newestFirst)),
  }
}

export function keepOrder(order: MemberOrder, members: Member[]): MemberOrder {
  const placed = new Set(Object.values(order).flat())
  const present = new Set(ids(members))
  const added = firstOrder(members.filter((member) => !placed.has(member.id)))
  const removed = [...placed].some((id) => !present.has(id))
  if (!removed && Object.values(added).flat().length === 0) return order
  return {
    waiting: [...added.waiting, ...order.waiting.filter((id) => present.has(id))],
    accounts: [...order.accounts.filter((id) => present.has(id)), ...added.accounts],
    rejected: [...added.rejected, ...order.rejected.filter((id) => present.has(id))],
  }
}

export function findMembers(members: Member[], query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return null
  return new Set(ids(members.filter((m) => `${m.display_name}\n${m.email}`.toLowerCase().includes(term))))
}
