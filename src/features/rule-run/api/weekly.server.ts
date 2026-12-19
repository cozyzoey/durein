import '@tanstack/react-start/server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { listRoles } from '@/entities/duty/api/queries'
import { BOARD_IDS, type BoardId } from '@/entities/duty/model/types'
import { addDays, addMonths, seoulToday } from '@/shared/lib/dates'
import { createAdminClient } from '@/shared/lib/supabase/admin.server'

import { planWrites, recordRun, runAgent } from './agent.server'
import { lastFilledDate } from './roster-notice.server'

async function fillBoard(supabase: SupabaseClient, boardId: BoardId, today: string) {
  const roles = await listRoles(supabase, boardId)
  const lastFilled = await lastFilledDate(
    supabase,
    roles.map((r) => r.id),
    today,
  )
  const from = lastFilled && lastFilled >= today ? addDays(lastFilled, 1) : today
  const to = addDays(addMonths(today, 3), -1)
  if (from > to) return { boardId, filled: 0 }

  const run = await runAgent(supabase, { boardId, from, to, replace: false, today })
  if (!run.ok) return { boardId, filled: 0, skipped: run.message }
  const items = planWrites(run.base, run.cells, false)
  if (items.length === 0) return { boardId, filled: 0 }
  const { data: changeSet, error } = await supabase.rpc('set_assignments', {
    p_items: items,
    p_source: 'ai',
    p_reason: '주간 자동 배정',
  })
  if (error) throw error
  const published = run.issues.length === 0
  if (published) {
    const now = new Date().toISOString()
    const dates = [...new Set(items.map((item) => item.date))]
    const { error: publishError } = await supabase.from('duty_dates').upsert(
      dates.map((date) => ({ board_id: boardId, date, status: 'published', published_at: now })),
      { onConflict: 'board_id,date' },
    )
    if (publishError) throw publishError
  }
  await recordRun(supabase, {
    boardId,
    docId: run.docId,
    from,
    to,
    cells: run.cells,
    issues: run.issues,
    notes: run.notes,
    changeSet: changeSet as string,
    published,
    createdBy: null,
  })
  return { boardId, filled: items.length, published, issues: run.issues.length }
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
