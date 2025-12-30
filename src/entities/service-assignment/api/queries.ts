import { supabase } from '@/shared/lib/supabase'

import type {
  ServiceAssignment,
  ServiceAssignmentInsert,
  ServiceAssignmentUpdate,
} from '../model/types'

export const serviceAssignmentQueries = {
  getByServiceId: async (serviceId: number): Promise<ServiceAssignment[]> => {
    const { data, error } = await supabase
      .from('service_assignments')
      .select('*')
      .eq('service_id', serviceId)

    if (error) throw error
    return data
  },

  create: async (
    assignment: ServiceAssignmentInsert
  ): Promise<ServiceAssignment> => {
    const { data, error } = await supabase
      .from('service_assignments')
      .insert(assignment)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (
    id: number,
    assignment: ServiceAssignmentUpdate
  ): Promise<ServiceAssignment> => {
    const { data, error } = await supabase
      .from('service_assignments')
      .update(assignment)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  upsert: async (
    assignment: ServiceAssignmentInsert
  ): Promise<ServiceAssignment> => {
    const { data, error } = await supabase
      .from('service_assignments')
      .upsert(assignment, {
        onConflict: 'service_id,role_type_id',
      })
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('service_assignments')
      .delete()
      .eq('id', id)

    if (error) throw error
  },
}
