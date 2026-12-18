import type { SupabaseClient } from '@supabase/supabase-js'

import type { Hymn } from '../model/hymn'

export async function getHymns(supabase: SupabaseClient, numbers: number[]) {
  if (numbers.length === 0) return []
  const { data, error } = await supabase.from('hymns').select('no, title, lyrics').in('no', numbers)
  if (error) throw error
  const byNo = new Map((data as Hymn[]).map((h) => [h.no, h]))
  return numbers.flatMap((no) => byNo.get(no) ?? [])
}
