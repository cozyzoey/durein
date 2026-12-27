import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import type { BoardId } from '@/entities/duty/model/types'

import { latestRuleDoc } from './agent.server'
import { buildPresets, lastFilledDate } from './roster-notice.server'

export async function loadRules(supabase: SupabaseClient, board: BoardId, today: string) {
  const [roles, doc] = await Promise.all([listRoles(supabase, board), latestRuleDoc(supabase, board)])
  const lastFilled = await lastFilledDate(
    supabase,
    roles.map((r) => r.id),
    today,
  )
  return { doc, presets: buildPresets(today, lastFilled) }
}

export type RulesData = Awaited<ReturnType<typeof loadRules>>
