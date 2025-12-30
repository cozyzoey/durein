import { supabase } from '@/shared/lib/supabase'

import type { RoleType, RoleTypeInsert, RoleTypeUpdate } from '../model/types'

export const roleTypeQueries = {
  getAll: async (): Promise<RoleType[]> => {
    const { data, error } = await supabase
      .from('service_role_types')
      .select('*')
      .eq('is_active', true)
      .order('display_order')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<RoleType | null> => {
    const { data, error } = await supabase
      .from('service_role_types')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (roleType: RoleTypeInsert): Promise<RoleType> => {
    const { data, error } = await supabase
      .from('service_role_types')
      .insert(roleType)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (id: number, roleType: RoleTypeUpdate): Promise<RoleType> => {
    const { data, error } = await supabase
      .from('service_role_types')
      .update(roleType)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('service_role_types')
      .update({ is_active: false })
      .eq('id', id)

    if (error) throw error
  },
}
