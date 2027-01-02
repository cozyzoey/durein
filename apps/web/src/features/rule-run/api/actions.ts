import { createServerFn } from '@tanstack/react-start'

import { type BoardId, isBoardId } from '@/entities/duty/model/types'
import { createPublicClient } from '@durein/platform/supabase/server'
import { requireEditor } from '@durein/platform/viewer.server'
import { addDays, isIsoDate, seoulToday } from '@durein/platform/dates'

import { checkCells, type DraftCell } from '../model/agent-check'
import { latestRuleDoc, loadBase, planWrites, recordRun, runAgent } from './agent.server'

type RangeInput = { boardId: BoardId; from: string; to: string; replace: boolean }

function rangeInput(input: RangeInput): RangeInput {
  return { boardId: input.boardId, from: String(input.from), to: String(input.to), replace: !!input.replace }
}

function badRange(input: RangeInput) {
  if (!isBoardId(input.boardId)) return '표를 확인해 주세요.'
  if (!isIsoDate(input.from) || !isIsoDate(input.to) || input.from > input.to) return '기간을 확인해 주세요.'
  if (addDays(input.from, 200) < input.to) return '한 번에 6개월까지만 만들 수 있어요.'
  return null
}

export const loadPublicRuleDoc = createServerFn({ method: 'GET' })
  .validator((input: { boardId: BoardId }) => ({ boardId: input.boardId }))
  .handler(async ({ data: { boardId } }) => {
    if (!isBoardId(boardId)) return null
    const doc = await latestRuleDoc(createPublicClient(), boardId)
    return doc && { version: doc.version, body: doc.body, createdAt: doc.created_at }
  })

export const saveRuleDoc = createServerFn({ method: 'POST' })
  .validator((input: { boardId: BoardId; body: string }) => ({ boardId: input.boardId, body: String(input.body) }))
  .handler(async ({ data: input }) => {
    const { supabase, viewer } = await requireEditor(input.boardId)
    if (!isBoardId(input.boardId)) return { ok: false as const, message: '표를 확인해 주세요.' }
    const body = input.body.trim()
    if (!body || body.length > 20000)
      return { ok: false as const, message: '규칙은 1자 이상 2만 자 이하로 적어 주세요.' }
    const last = await latestRuleDoc(supabase, input.boardId)
    if (last?.body === body) return { ok: true as const, version: last.version }
    const { data, error } = await supabase
      .from('rule_documents')
      .insert({ board_id: input.boardId, version: (last?.version ?? 0) + 1, body, created_by: viewer.userId })
      .select('version')
      .single()
    if (error) return { ok: false as const, message: '저장하지 못했어요.' }
    return { ok: true as const, version: data.version as number }
  })

export const previewAgent = createServerFn({ method: 'POST' })
  .validator(rangeInput)
  .handler(async ({ data: input }) => {
    const { supabase } = await requireEditor(input.boardId)
    const bad = badRange(input)
    if (bad) return { ok: false as const, message: bad }
    const run = await runAgent(supabase, { ...input, today: seoulToday() })
    if (!run.ok) return run
    const changes = planWrites(run.base, run.cells, input.replace)
    return {
      ok: true as const,
      cells: run.cells,
      issues: run.issues,
      notes: run.notes,
      changed: changes.length,
      roles: run.base.roles.map((r) => ({ id: r.id, name: r.name, group: r.group_name })),
      dates: run.base.check.dates,
      current: run.base.current.map((a) => ({ roleId: a.role_id, date: a.date, value: a.value })),
    }
  })

export const applyAgent = createServerFn({ method: 'POST' })
  .validator((input: RangeInput & { cells: DraftCell[] }) => ({
    ...rangeInput(input),
    cells: (Array.isArray(input.cells) ? input.cells : []).slice(0, 2000).map((c) => ({
      date: String(c.date),
      roleId: String(c.roleId),
      value: String(c.value).slice(0, 200),
    })),
  }))
  .handler(async ({ data: input }) => {
    const { supabase, viewer } = await requireEditor(input.boardId)
    const bad = badRange(input)
    if (bad) return { ok: false as const, message: bad }
    const doc = await latestRuleDoc(supabase, input.boardId)
    if (!doc) return { ok: false as const, message: '규칙 문서를 먼저 저장해 주세요.' }
    const base = await loadBase(supabase, { ...input, today: seoulToday() })
    const { cells, issues } = checkCells(input.cells, base.check)
    const items = planWrites(base, cells, input.replace)
    if (items.length === 0) return { ok: true as const, applied: 0 }
    const { data: changeSet, error } = await supabase.rpc('set_assignments', {
      p_items: items,
      p_source: 'ai',
      p_reason: input.replace ? '규칙 문서로 다시 배정' : '규칙 문서로 배정',
    })
    if (error) return { ok: false as const, message: '적용하지 못했어요.' }
    const dates = [...new Set(items.map((item) => item.date))]
    const { error: statusError } = await supabase.rpc('set_duty_dates_status', {
      p_board_id: input.boardId,
      p_dates: dates,
      p_status: 'draft',
    })
    if (statusError) return { ok: false as const, message: '배정은 넣었지만 공개 전으로 바꾸지 못했어요.' }
    await recordRun(supabase, {
      boardId: input.boardId,
      docId: doc.id,
      from: input.from,
      to: input.to,
      cells,
      issues,
      notes: [],
      changeSet: changeSet as string,
      published: false,
      createdBy: viewer.userId,
    })
    return { ok: true as const, applied: items.length }
  })
