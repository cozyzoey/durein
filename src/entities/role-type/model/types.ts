export const 예배섬김코드 = {
  사회: 'MC',
  대표기도: 'PRAYER',
  성가반주: 'CHOIR_PIANO',
  찬양인도: 'WORSHIP_LEADER',
  찬양서브: 'WORSHIP_SUB',
  반주: 'PIANO',
  드럼: 'DRUM',
  오르간: 'ORGAN',
  PPT: 'PPT',
  기도인도: 'PRAYER_LEADER',
} as const

export type RoleTypeCode = (typeof 예배섬김코드)[keyof typeof 예배섬김코드]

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
