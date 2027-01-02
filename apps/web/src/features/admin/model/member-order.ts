import type { Member } from './member'
import { statusOf } from './member-status'

export type MemberSection = 'waiting' | 'accounts' | 'rejected'
export type MemberOrder = Record<MemberSection, string[]>

export function sectionOf(member: Pick<Member, 'role'>): MemberSection {
  const status = statusOf(member)
  if (status === 'pending') return 'waiting'
  return status === 'rejected' ? 'rejected' : 'accounts'
}

const newestFirst = (a: Member, b: Member) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)
export const byName = (a: Member, b: Member) =>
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
  const keep = (section: MemberSection) => [...order[section].filter((id) => present.has(id)), ...added[section]]
  return { waiting: keep('waiting'), accounts: keep('accounts'), rejected: keep('rejected') }
}

export function findMembers(members: Member[], query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return null
  return new Set(ids(members.filter((m) => `${m.display_name}\n${m.email}`.toLowerCase().includes(term))))
}
