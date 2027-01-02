import type { AppRole, Viewer } from '@durein/platform/viewer'

export type Member = {
  id: string
  email: string
  display_name: string
  role: AppRole
  person_id: string | null
  created_at: string
  updated_at: string
}

export type MemberRoles = Map<string, Viewer['moduleRoles']>

export function groupMemberRoles(rows: { user_id: string; module: string; role: string }[]): MemberRoles {
  const all: MemberRoles = new Map()
  for (const { user_id, module, role } of rows) {
    const mine = all.get(user_id) ?? {}
    all.set(user_id, mine)
    ;(mine[module] ??= []).push(role)
  }
  return all
}

export function memberLabel({ display_name, email }: Pick<Member, 'display_name' | 'email'>) {
  return display_name ? `${display_name} (${email})` : email
}

export function findNamesakes(members: Member[]) {
  const seen = new Set<string>()
  const shared = new Set<string>()
  for (const { display_name: name } of members) (seen.has(name) ? shared : seen).add(name)
  return shared
}
