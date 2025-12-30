export interface Team {
  id: number
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}

export type TeamInsert = Omit<Team, 'id' | 'created_at'>
export type TeamUpdate = Partial<TeamInsert>
