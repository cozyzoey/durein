export interface ServiceType {
  id: number
  name: string
  day_of_week: number
  default_time: string
  description: string | null
  display_order: number
  is_active: boolean
  created_at: string
}

export type ServiceTypeInsert = Omit<ServiceType, 'id' | 'created_at'>
export type ServiceTypeUpdate = Partial<ServiceTypeInsert>
