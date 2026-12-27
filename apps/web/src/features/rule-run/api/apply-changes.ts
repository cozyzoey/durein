import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'

import { requireBoardEditor } from '@/entities/viewer/api/viewer.server'
import { addDays, seoulToday } from '@/shared/lib/dates'

import { applySchema } from '../model/apply-schema'

type Result = { ok: true; message: string } | { ok: false; message: string }

function candidateColumn(ref: z.infer<typeof applySchema>['candidates'][number]['ref']) {
  if ('person' in ref) return { person_id: ref.person }
  if ('unit' in ref) return { unit_id: ref.unit }
  return { label: ref.label }
}

export const applyAssistChanges = createServerFn({ method: 'POST' })
  .validator((input: unknown) => applySchema.parse(input))
  .handler(async ({ data: input }): Promise<Result> => {
    const { supabase } = await requireBoardEditor(input.boardId)
    const { data: boardRoles } = await supabase.from('duty_roles').select('id, sort').eq('board_id', input.boardId)
    const known = new Set((boardRoles ?? []).map((r) => r.id as string))
    const used = [...input.cells, ...input.candidates, ...input.roles.filter((r) => r.action === 'update')].map(
      (x) => x.roleId as string,
    )
    if (used.some((id) => !known.has(id))) return { ok: false, message: '이 표에 없는 역할이 있어요.' }

    let sort = Math.max(0, ...(boardRoles ?? []).map((r) => r.sort as number))
    for (const role of input.roles) {
      const row = { name: role.name, group_name: role.groupName, scheduled: role.scheduled }
      const { error } =
        role.action === 'add'
          ? await supabase.from('duty_roles').insert({ board_id: input.boardId, ...row, sort: (sort += 10) })
          : await supabase.from('duty_roles').update(row).eq('id', role.roleId)
      if (error) return { ok: false, message: '역할을 저장하지 못했어요.' }
    }

    const today = seoulToday()
    for (const change of input.candidates) {
      const column = candidateColumn(change.ref)
      const [key, value] = Object.entries(column)[0]
      const { data: active } = await supabase
        .from('duty_role_candidates')
        .select('id, valid_from')
        .eq('role_id', change.roleId)
        .eq(key, value)
        .or(`valid_to.is.null,valid_to.gte.${today}`)
      const rows = active ?? []
      if (change.action === 'add') {
        if (rows.length) continue
        const { data: last } = await supabase
          .from('duty_role_candidates')
          .select('position')
          .eq('role_id', change.roleId)
          .order('position', { ascending: false })
          .limit(1)
          .maybeSingle()
        const { error } = await supabase
          .from('duty_role_candidates')
          .insert({ role_id: change.roleId, ...column, position: (last?.position ?? -1) + 1, valid_from: today })
        if (error) return { ok: false, message: '후보를 넣지 못했어요.' }
      } else {
        const future = rows.filter((r) => r.valid_from >= today).map((r) => r.id as string)
        const current = rows.filter((r) => r.valid_from < today).map((r) => r.id as string)
        if (future.length) await supabase.from('duty_role_candidates').delete().in('id', future)
        if (current.length)
          await supabase
            .from('duty_role_candidates')
            .update({ valid_to: addDays(today, -1) })
            .in('id', current)
      }
    }

    if (input.cells.length) {
      const { error } = await supabase.rpc('set_assignments', {
        p_items: input.cells.map((c) => ({ role_id: c.roleId, date: c.date, value: c.value })),
        p_source: 'ai',
        p_reason: 'AI 도우미',
      })
      if (error) return { ok: false, message: '칸을 바꾸지 못했어요.' }
    }

    for (const { date, ...patch } of input.dates) {
      const { error } = await supabase
        .from('duty_dates')
        .upsert({ board_id: input.boardId, date, ...patch }, { onConflict: 'board_id,date' })
      if (error) return { ok: false, message: '날짜를 저장하지 못했어요.' }
    }

    for (const status of ['published', 'draft'] as const) {
      const dates = input.status.filter((s) => s.status === status).map((s) => s.date)
      if (!dates.length) continue
      const { error } = await supabase.rpc('set_duty_dates_status', {
        p_board_id: input.boardId,
        p_dates: dates,
        p_status: status,
      })
      if (error) return { ok: false, message: '공개 상태를 바꾸지 못했어요.' }
    }

    return { ok: true, message: '적용했어요.' }
  })
