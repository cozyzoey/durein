import type { AppRole } from '@durein/platform/viewer'

export type Member = {
  id: string
  email: string
  display_name: string
  role: AppRole
  person_id: string | null
  created_at: string
  updated_at: string
}

export function memberLabel({ display_name, email }: Pick<Member, 'display_name' | 'email'>) {
  return display_name ? `${display_name} (${email})` : email
}
