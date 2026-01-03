export const 예배코드 = {
  주일낮예배: 'SUNDAY_MORNING',
  주일오후예배: 'SUNDAY_AFTERNOON',
  금요심야기도: 'FRIDAY_NIGHT',
  성탄예배: 'CHRISTMAS',
  송구영신예배: 'NEW_YEAR_EVE',
} as const

export type ServiceTypeCode = (typeof 예배코드)[keyof typeof 예배코드]

export interface ServiceType {
  id: number
  code: ServiceTypeCode
  name: string
  default_time: string
  description: string | null
  display_order: number
  is_active: boolean
  created_at: string
}

export type ServiceTypeInsert = Omit<ServiceType, 'id' | 'created_at'>
export type ServiceTypeUpdate = Partial<ServiceTypeInsert>
