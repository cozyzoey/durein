import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import { BOARD_IDS, type BoardId } from '@/entities/duty/model/types'
import { ENGINE_VERSION, ruleSpecSchema } from '@/entities/rule-spec/model/schema'
import { addDays, addMonths, seoulToday } from '@/shared/lib/dates'
import { createAdminClient } from '@/shared/lib/supabase/admin.server'

import { refColumns } from '../model/ref-columns'
import { previewSpec } from './preview.server'
import { lastFilledDate } from './roster-notice.server'

async function fillBoard(supabase: SupabaseClient, boardId: BoardId, today: string) {
  const { data: specRow } = await supabase
    .from('rule_specs')
    .select('id, spec')
    .eq('board_id', boardId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const spec = ruleSpecSchema.safeParse(specRow?.spec)
  if (!specRow || !spec.success) return { boardId, filled: 0, skipped: '저장된 규칙 없음' }
  const roles = await listRoles(supabase, boardId)
  const lastFilled = await lastFilledDate(
    supabase,
    roles.map((r) => r.id),
    today,
  )
  const from = lastFilled && lastFilled >= today ? addDays(lastFilled, 1) : today
  const to = addDays(addMonths(today, 2), -1)
  if (from > to) return { boardId, filled: 0 }

  const preview = await previewSpec(supabase, { boardId, spec: spec.data, from, to, seed: '' })
  if (!preview.ok) return { boardId, filled: 0, skipped: preview.message }
  const taken = new Set(preview.current.map((c) => `${c.role_id}|${c.date}`))
  const published = new Set(preview.published)
  const items = preview.table
    .filter((cell) => !cell.fixed && !published.has(cell.date) && !taken.has(`${cell.roleId}|${cell.date}`))
    .map((cell) => ({ role_id: cell.roleId, date: cell.date, value: cell.value, ...refColumns(cell.ref) }))
  if (items.length === 0) return { boardId, filled: 0 }
  const { data: changeSet, error } = await supabase.rpc('set_assignments', {
    p_items: items,
    p_source: 'rule',
    p_reason: '주간 자동 생성',
  })
  if (error) throw error
  await supabase.from('generation_runs').insert({
    rule_spec_id: specRow.id,
    board_id: boardId,
    range_from: from,
    range_to: to,
    roster: preview.snapshot.roster,
    calendar: preview.snapshot.calendar,
    carry_in: preview.snapshot.carryIn,
    seed: preview.seed,
    engine_version: ENGINE_VERSION,
    result: preview.table,
    warnings: preview.warnings,
    applied_change_set: changeSet,
  })
  return { boardId, filled: items.length }
}

async function pruneOld(supabase: SupabaseClient, today: string) {
  const cutoff = addMonths(today, -12)
  const steps = [
    supabase.from('duty_assignments').delete().lt('date', cutoff),
    supabase.from('assignment_changes').delete().lt('date', cutoff),
    supabase.from('duty_dates').delete().lt('date', cutoff),
    supabase.from('candidate_absences').delete().lt('date_to', cutoff),
    supabase.from('generation_runs').delete().lt('range_to', cutoff),
  ]
  for (const step of steps) {
    const { error } = await step
    if (error) throw error
  }
  return cutoff
}

export async function handleWeeklyRoster(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ message: 'unauthorized' }, { status: 401 })
  }
  const supabase = createAdminClient()
  if (!supabase) return Response.json({ message: 'SUPABASE_SERVICE_ROLE_KEY가 없어요.' }, { status: 503 })
  const today = seoulToday()
  const results = []
  for (const boardId of BOARD_IDS) results.push(await fillBoard(supabase, boardId, today))
  const prunedBefore = await pruneOld(supabase, today)
  return Response.json({ today, results, prunedBefore })
}
