import { listAssignments, listDates, listRoles } from '@/entities/duty/api/queries'
import { bulletinRosterDates, buildBulletinRoster } from '@/entities/duty/model/bulletin-roster'
import { type BoardId, cellKey } from '@/entities/duty/model/types'
import { createClient } from '@durein/platform/supabase/client'
import { addDays } from '@durein/platform/dates'

export async function loadRosterRows(boardId: BoardId, bulletinDate: string) {
  const supabase = createClient()
  const roles = await listRoles(supabase, boardId)
  const offsets = roles.map((role) => bulletinRosterDates(role, bulletinDate))
  const from = offsets.reduce((min, [a]) => (a < min ? a : min), bulletinDate)
  const to = offsets.reduce((max, [, b]) => (b > max ? b : max), addDays(bulletinDate, 7))
  const [assignments, dates] = await Promise.all([
    listAssignments(
      supabase,
      roles.map((r) => r.id),
      from,
      to,
    ),
    listDates(supabase, boardId, from, to),
  ])
  const values = new Map(assignments.map((a) => [cellKey(a.role_id, a.date), a.value]))
  return buildBulletinRoster(roles, values, dates, bulletinDate)
}
