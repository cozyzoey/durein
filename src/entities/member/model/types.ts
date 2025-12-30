export interface Member {
  id: number
  name: string
  phone: string | null
  email: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type MemberInsert = Omit<Member, 'id' | 'created_at' | 'updated_at'>
export type MemberUpdate = Partial<MemberInsert>
