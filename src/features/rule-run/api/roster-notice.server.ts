import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listAssignments } from '@/entities/duty/api/queries'
import type { BoardId } from '@/entities/duty/model/types'
import { refKey, ruleSpecSchema } from '@/entities/rule-spec/model/schema'
import { addDays, addMonths } from '@/shared/lib/dates'

import { findIssues } from '../model/roster-check'
import { autoRules, loadRoster, poolOf } from './build-inputs'

export type RosterNotice = { removed: number; renamed: number; added: string[] }

export async function lastFilledDate(supabase: SupabaseClient, roleIds: string[], today: string) {
  if (roleIds.length === 0) return null
  const { data } = await supabase
    .from('duty_assignments')
    .select('date')
    .in('role_id', roleIds)
    .gte('date', today)
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data?.date as string | undefined) ?? null
}

export function buildPresets(today: string, lastFilled: string | null) {
  const nextFrom = lastFilled ? addDays(lastFilled, 1) : today
  const redoFrom = addDays(today, 14)
  return {
    next: { from: nextFrom, to: addDays(addMonths(nextFrom, 2), -1) },
    redo: {
      from: redoFrom,
      to: lastFilled && lastFilled > redoFrom ? lastFilled : addDays(addMonths(redoFrom, 2), -1),
    },
  }
}

export async function loadRosterNotice(
  supabase: SupabaseClient,
  boardId: BoardId,
  today: string,
): Promise<RosterNotice | null> {
  const [{ data: specRow }, { data: runRow }] = await Promise.all([
    supabase
      .from('rule_specs')
      .select('spec')
      .eq('board_id', boardId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('generation_runs')
      .select('created_at')
      .eq('board_id', boardId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const parsed = ruleSpecSchema.safeParse(specRow?.spec)
  if (!parsed.success || !runRow) return null
  const rules = autoRules(parsed.data)
  if (rules.length === 0) return null

  const { roster } = await loadRoster(supabase, boardId, today)
  const pools = new Map(rules.map((rule) => [rule.roleId, poolOf(rule, roster)]))
  const cells = await listAssignments(supabase, [...pools.keys()], today, addMonths(today, 4))
  const issues = findIssues(cells, pools, roster.names)

  const since = (runRow.created_at as string).slice(0, 10)
  const { data: fresh } = await supabase
    .from('duty_role_candidates')
    .select('role_id, person_id, unit_id, label')
    .in('role_id', [...pools.keys()])
    .gt('valid_from', since)
    .lte('valid_from', today)
  const added = [
    ...new Set(
      (fresh ?? []).map((row) => {
        const ref = row.person_id
          ? { person: row.person_id }
          : row.unit_id
            ? { unit: row.unit_id }
            : { label: row.label ?? '' }
        return 'label' in ref ? ref.label : (roster.names[refKey(ref)] ?? '?')
      }),
    ),
  ]
  if (issues.removed.length + issues.renamed.length + added.length === 0) return null
  return { removed: issues.removed.length, renamed: issues.renamed.length, added }
}
