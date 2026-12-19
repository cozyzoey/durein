import '@tanstack/react-start/server-only'

import type { BoardId } from '@/entities/duty/model/types'
import { generate } from '@/entities/rule-spec/model/engine'
import { type RuleSpec, ruleSpecSchema } from '@/entities/rule-spec/model/schema'
import { isIsoDate, seoulToday } from '@/shared/lib/dates'
import type { ServerSupabase } from '@/shared/lib/supabase/server'

import { buildInputs } from './build-inputs'

export type RunInput = { specId: string; from: string; to: string; seed: string }
export type DraftInput = { boardId: BoardId; spec: RuleSpec; from: string; to: string; seed: string }

export async function runPreview(supabase: ServerSupabase, input: RunInput) {
  const { data: row } = await supabase.from('rule_specs').select('board_id, spec').eq('id', input.specId).single()
  if (!row) return { ok: false as const, message: '규칙을 찾지 못했어요.' }
  return previewSpec(supabase, { ...input, boardId: row.board_id as BoardId, spec: ruleSpecSchema.parse(row.spec) })
}

export async function previewSpec(supabase: ServerSupabase, input: DraftInput) {
  if (!isIsoDate(input.from) || !isIsoDate(input.to) || input.from > input.to) {
    return { ok: false as const, message: '기간을 확인해 주세요.' }
  }
  const { boardId, spec } = input
  const inputs = await buildInputs(supabase, boardId, spec, input.from, input.to, seoulToday())
  const seed = input.seed.trim() || `${boardId}-${input.from}`
  const result = generate(spec, inputs.roster, inputs.calendar, inputs.carryIn, seed)
  return {
    ok: true as const,
    boardId,
    seed,
    roles: inputs.roles,
    columns: inputs.columns,
    published: inputs.published,
    current: inputs.current.map((a) => ({ role_id: a.role_id, date: a.date, value: a.value })),
    table: result.table,
    warnings: result.warnings,
    issues: inputs.issues,
    snapshot: { roster: inputs.roster, calendar: inputs.calendar, carryIn: inputs.carryIn },
  }
}
