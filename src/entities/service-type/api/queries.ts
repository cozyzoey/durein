import { supabase } from '@/shared/lib/supabase'

import type {
  ServiceType,
  ServiceTypeInsert,
  ServiceTypeUpdate,
} from '../model/types'

export const serviceTypeQueries = {
  getAll: async (): Promise<ServiceType[]> => {
    const { data, error } = await supabase
      .from('service_types')
      .select('*')
      .eq('is_active', true)
      .order('display_order')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<ServiceType | null> => {
    const { data, error } = await supabase
      .from('service_types')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (serviceType: ServiceTypeInsert): Promise<ServiceType> => {
    const { data, error } = await supabase
      .from('service_types')
      .insert(serviceType)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (
    id: number,
    serviceType: ServiceTypeUpdate
  ): Promise<ServiceType> => {
    const { data, error } = await supabase
      .from('service_types')
      .update(serviceType)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('service_types')
      .update({ is_active: false })
      .eq('id', id)

    if (error) throw error
  },
}
