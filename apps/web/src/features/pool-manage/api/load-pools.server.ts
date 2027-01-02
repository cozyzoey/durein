import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import type { BoardId } from '@/entities/duty/model/types'

import { type CandidateRow, latestName } from '../model/candidates'
import type { CandidateOption } from '../ui/candidate-picker'

const KIND_HINTS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

export async function listActiveCandidates(supabase: SupabaseClient, roleIds: string[], today: string) {
  const { data, error } = await supabase
    .from('duty_role_candidates')
    .select('id, role_id, person_id, unit_id, label, position, people(name), units(unit_names(name, valid_from))')
    .in('role_id', roleIds)
    .lte('valid_from', today)
    .or(`valid_to.is.null,valid_to.gte.${today}`)
    .order('position')
  if (error) throw error
  return (data ?? []) as unknown as CandidateRow[]
}

export async function loadPools(supabase: SupabaseClient, board: BoardId, today: string) {
  const roles = await listRoles(supabase, board)
  const [candidates, { data: people }, { data: units }] = await Promise.all([
    listActiveCandidates(
      supabase,
      roles.map((r) => r.id),
      today,
    ),
    supabase.from('people').select('id, name').eq('active', true).order('name'),
    supabase
      .from('units')
      .select('id, kind, active_to, unit_names(name, valid_from)')
      .or(`active_to.is.null,active_to.gte.${today}`),
  ])
  const options: CandidateOption[] = [
    ...((units ?? []) as { id: string; kind: string; unit_names: { name: string; valid_from: string }[] }[]).map(
      (u) => ({
        key: `u:${u.id}`,
        kind: 'unit' as const,
        id: u.id,
        name: latestName(u.unit_names),
        hint: KIND_HINTS[u.kind],
      }),
    ),
    ...(people ?? []).map((p) => ({
      key: `p:${p.id}`,
      kind: 'person' as const,
      id: p.id as string,
      name: p.name as string,
    })),
  ]
  return { roles, options, candidates }
}

export type PoolsData = Awaited<ReturnType<typeof loadPools>>
