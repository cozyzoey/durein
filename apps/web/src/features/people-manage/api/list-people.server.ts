import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

export type PersonRow = { id: string; name: string; title: string | null; active: boolean; created_at: string }

const PAGE_SIZE = 1000

export async function listPeople(supabase: SupabaseClient) {
  const people: PersonRow[] = []
  let page: PersonRow[]
  do {
    const { data, error } = await supabase
      .from('people')
      .select('id, name, title, active, created_at')
      .order('name')
      .order('created_at')
      .order('id')
      .range(people.length, people.length + PAGE_SIZE - 1)
    if (error) throw new Error('사람 목록을 불러오지 못했어요.')
    page = data
    people.push(...page)
  } while (page.length === PAGE_SIZE)
  return people
}
