import { supabase } from '@/shared/lib/supabase'

import type { Member, MemberInsert, MemberUpdate } from '../model/types'

export const memberQueries = {
  getAll: async (): Promise<Member[]> => {
    const { data, error } = await supabase
      .from('members')
      .select('*')
      .eq('is_active', true)
      .order('name')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<Member | null> => {
    const { data, error } = await supabase
      .from('members')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (member: MemberInsert): Promise<Member> => {
    const { data, error } = await supabase
      .from('members')
      .insert(member)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (id: number, member: MemberUpdate): Promise<Member> => {
    const { data, error } = await supabase
      .from('members')
      .update(member)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('members')
      .update({ is_active: false })
      .eq('id', id)

    if (error) throw error
  },
}
