import { supabase } from '@/shared/lib/supabase'

import type { Service, ServiceInsert, ServiceUpdate } from '../model/types'

export const serviceQueries = {
  getByMonth: async (year: number, month: number): Promise<Service[]> => {
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const endDate = new Date(year, month + 1, 0)
    const endDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .gte('service_date', startDate)
      .lte('service_date', endDateStr)
      .order('service_date')
      .order('service_time')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<Service | null> => {
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (service: ServiceInsert): Promise<Service> => {
    const { data, error } = await supabase
      .from('services')
      .insert(service)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (id: number, service: ServiceUpdate): Promise<Service> => {
    const { data, error } = await supabase
      .from('services')
      .update(service)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase.from('services').delete().eq('id', id)

    if (error) throw error
  },
}
