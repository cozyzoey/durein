'use server'

import { revalidatePath } from 'next/cache'

import { type BoardId, isBoardId } from '@/entities/duty/model/types'
import { generate } from '@/entities/rule-spec/model/engine'
import { ENGINE_VERSION, ruleSpecSchema, SPEC_VERSION } from '@/entities/rule-spec/model/schema'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { isIsoDate } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'

import { buildInputs } from './build-inputs'

async function editor() {
  const viewer = await getViewer()
  if (!viewer.isEditor) throw new Error('forbidden')
  return { supabase: await createClient(), viewer }
}

export async function saveSpec(input: { boardId: BoardId; name: string; spec: unknown; validFrom: string | null }) {
  const { supabase, viewer } = await editor()
  if (!isBoardId(input.boardId)) return { ok: false as const, message: '표를 확인해 주세요.' }
  const parsed = ruleSpecSchema.safeParse(input.spec)
  if (!parsed.success) return { ok: false as const, message: `규칙 형식이 맞지 않아요: ${parsed.error.issues[0]?.message}` }
  const name = input.name.trim().slice(0, 60) || '기본 규칙'
  const { data: last } = await supabase
    .from('rule_specs')
    .select('version')
    .eq('board_id', input.boardId)
    .eq('name', name)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  const { data, error } = await supabase
    .from('rule_specs')
    .insert({
      board_id: input.boardId,
      name,
      version: (last?.version ?? 0) + 1,
      spec: parsed.data,
      spec_version: SPEC_VERSION,
      engine_version: ENGINE_VERSION,
      valid_from: input.validFrom && isIsoDate(input.validFrom) ? input.validFrom : null,
      created_by: viewer.userId,
    })
    .select('id, version')
    .single()
  if (error) return { ok: false as const, message: '저장하지 못했어요.' }
  revalidatePath(`/roster/${input.boardId}/rules`)
  return { ok: true as const, id: data.id as string, version: data.version as number }
}

export async function previewRun(input: { specId: string; from: string; to: string; seed: string }) {
  const { supabase } = await editor()
  if (!isIsoDate(input.from) || !isIsoDate(input.to) || input.from > input.to) {
    return { ok: false as const, message: '기간을 확인해 주세요.' }
  }
  const { data: row } = await supabase.from('rule_specs').select('board_id, spec').eq('id', input.specId).single()
  if (!row) return { ok: false as const, message: '규칙을 찾지 못했어요.' }
  const spec = ruleSpecSchema.parse(row.spec)
  const inputs = await buildInputs(supabase, row.board_id, spec, input.from, input.to)
  const seed = input.seed.trim() || `${row.board_id}-${input.from}`
  const result = generate(spec, inputs.roster, inputs.calendar, inputs.carryIn, seed)
  return {
    ok: true as const,
    boardId: row.board_id as BoardId,
    seed,
    roles: inputs.roles,
    columns: inputs.columns,
    published: inputs.published,
    current: inputs.current.map((a) => ({ role_id: a.role_id, date: a.date, value: a.value })),
    table: result.table,
    warnings: result.warnings,
    snapshot: { roster: inputs.roster, calendar: inputs.calendar, carryIn: inputs.carryIn },
  }
}

export async function applyRun(input: { specId: string; from: string; to: string; seed: string }) {
  const { supabase, viewer } = await editor()
  const preview = await previewRun(input)
  if (!preview.ok) return preview
  const published = new Set(preview.published)
  const currentMap = new Map(preview.current.map((c) => [`${c.role_id}|${c.date}`, c.value]))
  const items = preview.table
    .filter((cell) => !published.has(cell.date))
    .filter((cell) => currentMap.get(`${cell.roleId}|${cell.date}`) !== cell.value)
    .map((cell) => ({ role_id: cell.roleId, date: cell.date, value: cell.value }))
  if (items.length === 0) return { ok: true as const, applied: 0 }
  const { data: changeSet, error } = await supabase.rpc('set_assignments', {
    p_items: items,
    p_source: 'rule',
    p_reason: '규칙 적용',
  })
  if (error) return { ok: false as const, message: '적용하지 못했어요.' }
  await supabase.from('generation_runs').insert({
    rule_spec_id: input.specId,
    board_id: preview.boardId,
    range_from: input.from,
    range_to: input.to,
    roster: preview.snapshot.roster,
    calendar: preview.snapshot.calendar,
    carry_in: preview.snapshot.carryIn,
    seed: preview.seed,
    engine_version: ENGINE_VERSION,
    result: preview.table,
    warnings: preview.warnings,
    applied_change_set: changeSet,
    created_by: viewer.userId,
  })
  revalidatePath(`/roster/${preview.boardId}`)
  return { ok: true as const, applied: items.length }
}
