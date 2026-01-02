export type RoleTypeCode =
  | 'MC'
  | 'PRAYER'
  | 'CHOIR_PIANO'
  | 'WORSHIP_LEADER'
  | 'WORSHIP_SUB'
  | 'PIANO'
  | 'DRUM'
  | 'ORGAN'
  | 'PPT'
  | 'PRAYER_LEADER'

export interface RoleType {
  id: number
  code: RoleTypeCode
  name: string
  display_order: number
  is_active: boolean
  created_at: string
}

export type RoleTypeInsert = Omit<RoleType, 'id' | 'created_at'>
export type RoleTypeUpdate = Partial<RoleTypeInsert>
