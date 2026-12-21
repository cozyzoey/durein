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
  const horizon = addDays(addMonths(today, 3), -1)
  const nextWeek = addDays(from, 6)
  const to = nextWeek > horizon ? nextWeek : horizon

  const run = await runAgent(supabase, { boardId, from, to, replace: false, today })
  if (!run.ok) return { status: run.skip ? 'skipped' : 'failed', message: run.message } as const
  const items = planWrites(run.base, run.cells, false)
  if (items.length === 0) return { status: 'nothing' } as const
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
  return { status: 'filled', filled: items.length, published, issues: run.issues.length } as const
}

async function pruneOld(supabase: SupabaseClient, today: string) {
  const cutoff = addMonths(today, -12)
  const steps = [
    supabase.from('candidate_absences').delete().lt('date_to', cutoff),
    supabase.from('generation_runs').delete().lt('range_to', cutoff),
    supabase.from('roster_cron_runs').delete().lt('run_date', cutoff),
  ]
  for (const step of steps) {
    const { error } = await step
    if (error) throw error
  }
  return cutoff
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return String(error)
}

export async function handleWeeklyRoster(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ message: 'unauthorized' }, { status: 401 })
  }
  const supabase = createAdminClient()
  if (!supabase) return Response.json({ message: 'SUPABASE_SERVICE_ROLE_KEY가 없어요.' }, { status: 503 })
  const today = seoulToday()
  const rows = []
  for (const boardId of BOARD_IDS) {
    const result = await fillBoard(supabase, boardId, today).catch((error: unknown) => {
      console.error('weekly roster failed', boardId, error)
      return { status: 'failed', message: errorMessage(error) } as const
    })
    rows.push({ run_date: today, board_id: boardId, ...result })
  }
  await pruneOld(supabase, today).catch((error: unknown) => {
    console.error('weekly prune failed', error)
    rows.push({ run_date: today, board_id: null, status: 'failed', message: `정리 실패: ${errorMessage(error)}` })
  })
  const { error } = await supabase.from('roster_cron_runs').insert(rows)
  if (error) console.error('weekly roster log failed', error)
  const ok = !error && rows.every((row) => row.status !== 'failed')
  return Response.json({ today, rows }, { status: ok ? 200 : 500 })
}
