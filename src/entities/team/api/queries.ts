import { supabase } from '@/shared/lib/supabase'

import type { Team, TeamInsert, TeamUpdate } from '../model/types'

export const teamQueries = {
  getAll: async (): Promise<Team[]> => {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('is_active', true)
      .order('name')

    if (error) throw error
    return data
  },

  getById: async (id: number): Promise<Team | null> => {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data
  },

  create: async (team: TeamInsert): Promise<Team> => {
    const { data, error } = await supabase
      .from('teams')
      .insert(team)
      .select()
      .single()

    if (error) throw error
    return data
  },

  update: async (id: number, team: TeamUpdate): Promise<Team> => {
    const { data, error } = await supabase
      .from('teams')
      .update(team)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  delete: async (id: number): Promise<void> => {
    const { error } = await supabase
      .from('teams')
      .update({ is_active: false })
      .eq('id', id)

    if (error) throw error
  },
}
