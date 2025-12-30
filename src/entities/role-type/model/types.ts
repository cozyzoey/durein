export interface RoleType {
  id: number
  name: string
  display_order: number
  is_active: boolean
  created_at: string
}

export type RoleTypeInsert = Omit<RoleType, 'id' | 'created_at'>
export type RoleTypeUpdate = Partial<RoleTypeInsert>
