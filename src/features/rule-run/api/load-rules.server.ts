import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import { defaultPeriod, periodRange } from '@/entities/duty/model/period'
import type { BoardId } from '@/entities/duty/model/types'

import type { SavedSpec } from '../ui/rule-workspace'
import { buildPresets, lastFilledDate } from './roster-notice.server'

export async function loadRules(supabase: SupabaseClient, board: BoardId, today: string) {
  const [roles, { data }] = await Promise.all([
    listRoles(supabase, board),
    supabase
      .from('rule_specs')
      .select('id, name, version, spec, created_at')
      .eq('board_id', board)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  const next = defaultPeriod(today)
  const { from, to } = periodRange(next.year, next.period)
  const lastFilled = await lastFilledDate(
    supabase,
    roles.map((r) => r.id),
    today,
  )
  return {
    roles,
    specs: (data ?? []) as SavedSpec[],
    defaultFrom: from < today ? today : from,
    defaultTo: to,
    presets: buildPresets(today, lastFilled),
  }
}

export type RulesData = Awaited<ReturnType<typeof loadRules>>
