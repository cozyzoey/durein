import { createServerFn } from '@tanstack/react-start'

import { type BoardId, isBoardId } from '@/entities/duty/model/types'
import { ENGINE_VERSION, type Ref, ruleSpecSchema, SPEC_VERSION } from '@/entities/rule-spec/model/schema'
import { requireEditor } from '@/entities/viewer/api/viewer.server'
import { isIsoDate } from '@/shared/lib/dates'

import { previewSpec, type RunInput, runPreview } from './preview.server'

function refColumns(ref: Ref | undefined) {
  if (!ref || 'label' in ref) return { person_ids: [], unit_id: null }
  return 'person' in ref ? { person_ids: [ref.person], unit_id: null } : { person_ids: [], unit_id: ref.unit }
}

function runInput(input: RunInput): RunInput {
  return {
    specId: String(input.specId),
    from: String(input.from),
    to: String(input.to),
    seed: String(input.seed ?? ''),
  }
}

export const saveSpec = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      boardId: BoardId
      name: string
      spec: unknown
      validFrom: string | null
      prompt?: string | null
      aiSummary?: string | null
    }) => input,
  )
  .handler(async ({ data: input }) => {
    const { supabase, viewer } = await requireEditor()
    if (!isBoardId(input.boardId)) return { ok: false as const, message: '표를 확인해 주세요.' }
    const parsed = ruleSpecSchema.safeParse(input.spec)
    if (!parsed.success)
      return { ok: false as const, message: `규칙 형식이 맞지 않아요: ${parsed.error.issues[0]?.message}` }
    const name =
      String(input.name ?? '')
        .trim()
        .slice(0, 60) || '기본 규칙'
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
        prompt: input.prompt ? String(input.prompt).slice(0, 8000) : null,
        ai_summary: input.aiSummary ? String(input.aiSummary).slice(0, 4000) : null,
        created_by: viewer.userId,
      })
      .select('id, version')
      .single()
    if (error) return { ok: false as const, message: '저장하지 못했어요.' }
    return { ok: true as const, id: data.id as string, version: data.version as number }
  })

export const previewRun = createServerFn({ method: 'POST' })
  .validator(runInput)
  .handler(async ({ data }) => {
    const { supabase } = await requireEditor()
    return runPreview(supabase, data)
  })

export const previewDraft = createServerFn({ method: 'POST' })
  .validator((input: { boardId: BoardId; spec: unknown; from: string; to: string; seed: string }) => input)
  .handler(async ({ data: input }) => {
    const { supabase } = await requireEditor()
    if (!isBoardId(input.boardId)) return { ok: false as const, message: '표를 확인해 주세요.' }
    const parsed = ruleSpecSchema.safeParse(input.spec)
    if (!parsed.success)
      return { ok: false as const, message: `규칙 형식이 맞지 않아요: ${parsed.error.issues[0]?.message}` }
    return previewSpec(supabase, {
      boardId: input.boardId,
      spec: parsed.data,
      from: String(input.from),
      to: String(input.to),
      seed: String(input.seed ?? ''),
    })
  })

export const applyRun = createServerFn({ method: 'POST' })
  .validator(runInput)
  .handler(async ({ data: input }) => {
    const { supabase, viewer } = await requireEditor()
    const preview = await runPreview(supabase, input)
    if (!preview.ok) return preview
    const published = new Set(preview.published)
    const currentMap = new Map(preview.current.map((c) => [`${c.role_id}|${c.date}`, c.value]))
    const items = [
      ...preview.table
        .filter((cell) => !cell.fixed && !published.has(cell.date))
        .filter((cell) => currentMap.get(`${cell.roleId}|${cell.date}`) !== cell.value)
        .map((cell) => ({ role_id: cell.roleId, date: cell.date, value: cell.value, ...refColumns(cell.ref) })),
      ...preview.issues.renamed.map((cell) => ({
        role_id: cell.roleId,
        date: cell.date,
        value: cell.name,
        ...refColumns(cell.ref),
      })),
    ]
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
    return { ok: true as const, applied: items.length }
  })
