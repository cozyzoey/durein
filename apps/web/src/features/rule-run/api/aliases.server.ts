import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { buildAliases } from '../model/pseudonym'

export async function loadAliases(supabase: SupabaseClient, today: string) {
  const [{ data: people }, { data: units }] = await Promise.all([
    supabase.from('people').select('id, name'),
    supabase.from('units').select('id, unit_names(name, valid_from)'),
  ])
  const entries = [
    ...(people ?? []).map((p) => ({ ref: { person: p.id as string }, name: p.name as string })),
    ...((units ?? []) as { id: string; unit_names: { name: string; valid_from: string }[] }[]).flatMap((u) => {
      const names = [...u.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
      const current = names.find((n) => n.valid_from <= today) ?? names.at(-1)
      return current ? [{ ref: { unit: u.id }, name: current.name }] : []
    }),
  ]
  return buildAliases(entries)
}
