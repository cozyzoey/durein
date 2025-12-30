import { supabase } from '@/shared/lib/supabase'

import type {
  Department,
  DepartmentInsert,
  DepartmentUpdate,
} from '../model/types'

export const departmentQueries = {
  getAll: async (): Promise<Department[]> => {
    const { data, error } = await supabase
      .from('departments')
      .select('*')
      .eq('is_active', true)
      .order('name')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<Department | null> => {
    const { data, error } = await supabase
      .from('departments')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (dept: DepartmentInsert): Promise<Department> => {
    const { data, error } = await supabase
      .from('departments')
      .insert(dept)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (id: number, dept: DepartmentUpdate): Promise<Department> => {
    const { data, error } = await supabase
      .from('departments')
      .update(dept)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('departments')
      .update({ is_active: false })
      .eq('id', id)

    if (error) throw error
  },
}
