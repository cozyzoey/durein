export type ServiceCategory = 'REGULAR' | 'SPECIAL'
export type ServiceStatus = 'SCHEDULED' | 'COMPLETED'

export interface Service {
  id: number
  service_type_id: number | null
  title: string | null
  service_date: string
  service_time: string
  category: ServiceCategory
  memo: string | null
  status: ServiceStatus
  created_at: string
  updated_at: string
}

export type ServiceInsert = Omit<Service, 'id' | 'created_at' | 'updated_at'>
export type ServiceUpdate = Partial<ServiceInsert>
