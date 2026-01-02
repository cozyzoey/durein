export type ServiceTypeCode =
  | 'SUNDAY_MORNING'
  | 'SUNDAY_AFTERNOON'
  | 'FRIDAY_NIGHT'
  | 'CHRISTMAS'
  | 'NEW_YEAR_EVE'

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
