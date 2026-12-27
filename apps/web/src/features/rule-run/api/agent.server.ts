import '@tanstack/react-start/server-only'

import Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { listAssignments, listDates } from '@/entities/duty/api/queries'
import { buildColumns } from '@/entities/duty/model/grid'
import { BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { type Ref, refKey } from '@/entities/rule-spec/model/schema'
import { addDays } from '@durein/platform/dates'

import { type CheckContext, type CheckIssue, cellKey, checkCells, type DraftCell } from '../model/agent-check'
import { maskText, unmaskText } from '../model/pseudonym'
import { refColumns } from '../model/ref-columns'
import { toolInputSchema } from '@/shared/lib/tool-schema'
import { loadAliases } from './aliases.server'
import { loadRoster } from './roster.server'

export const AGENT_VERSION = 'agent-1'
const MODEL = 'claude-opus-5-5'

export type RuleDoc = { id: string; version: number; body: string; created_at: string }
export type AgentInput = { boardId: BoardId; from: string; to: string; replace: boolean; today: string }

const outputSchema = z.strictObject({
  cells: z.array(z.strictObject({ date: z.string(), roleId: z.string(), value: z.string() })),
  notes: z.array(z.string()),
})

const SYSTEM_PROMPT = `너는 두레교회 섬김표와 봉사표의 배정 담당자다. 교회가 글로 적어 둔 규칙 문서를 읽고, 주어진 기간의 빈 칸을 채운다. 네가 만든 배정은 검사를 거쳐 교인들에게 공개된다.

입력
- 규칙 문서: 이 표의 배정 규칙. 가장 우선한다.
- 역할: id, 묶음(예배 이름), 이름, 요일차, 담당자 목록(순서 있음), 담당자별 기간 제한, 부재.
- 날짜: 표의 열. 보통 주일이고, 이름이 붙은 특별한 날도 있다.
- 지난 배정: 기간 직전 반년 치. [날짜, 역할 id, 값].
- 그대로 둘 칸: 이미 채워져 있어 바꾸면 안 되는 칸. 출력하지 않는다.

배정하는 방법
- 문서에 적힌 규칙을 모두 지킨다. 문서와 아래 기본 규칙이 다르면 문서를 따른다.
- 문서에 따로 없으면 담당자 목록 순서대로 돌아가며, 지난 배정과 그대로 둘 칸의 마지막 사람 다음부터 이어간다. 목록에 같은 사람이 여러 번 있으면 그 순서 그대로 돈다.
- 문서가 정한 예외가 아니면 담당자마다 한 바퀴에 한 번꼴로 맡는다. 같은 사람이 너무 자주 또는 너무 드물게 맡지 않게 한다.
- 요일차가 있는 역할의 실제 날짜는 열 날짜에 요일차(일)를 더한 날이다. 몇째 주, 무슨 요일, 명절 같은 판단은 실제 날짜로 한다.
- 한 사람이 같은 날 같은 묶음에서 두 역할을 맡지 않는다. 문서가 허용하면 예외다.
- 부재 기간과 담당자 기간 제한을 지킨다.
- 조건 때문에 차례인 사람을 건너뛰면, 그 사람은 다음 차례에 먼저 세운다.
- 모든 날짜와 모든 역할을 빠짐없이 살핀다. 비워야 하는 칸은 출력하지 않는다.

출력
- cells: 채울 칸마다 date(열 날짜, YYYY-MM-DD), roleId, value. value는 담당자 목록의 별칭(P01, U01)이나 이름을 목록에 적힌 그대로 쓴다. 담당자 목록이 없는 역할은 문서에 적힌 글자를 쓴다.
- notes: 문서의 규칙마다 어떻게 적용했는지 한 줄씩, 해요체로. 지키지 못한 규칙, 문서가 모호해서 판단한 부분은 반드시 적는다. 사람은 별칭으로 적는다.

사람과 단위 이름은 P01, U01 같은 별칭으로 바뀌어 있다. 별칭을 그대로 쓰고 실명을 추측하지 않는다.`

export async function latestRuleDoc(supabase: SupabaseClient, boardId: BoardId) {
  const { data } = await supabase
    .from('rule_documents')
    .select('id, version, body, created_at')
    .eq('board_id', boardId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data as RuleDoc | null) ?? null
}

export async function loadBase(supabase: SupabaseClient, input: AgentInput) {
  const { boardId, from, to } = input
  const [{ roles: allRoles, roster, spans }, dates, aliases] = await Promise.all([
    loadRoster(supabase, boardId, from, to),
    listDates(supabase, boardId, from, to),
    loadAliases(supabase, input.today),
  ])
  const roles = allRoles.filter(
    (r) => r.scheduled && (!r.valid_to || r.valid_to >= from) && (!r.valid_from || r.valid_from <= to),
  )
  const roleIds = roles.map((r) => r.id)
  const skipped = new Set(dates.filter((d) => d.skip).map((d) => d.date))
  const columns = buildColumns(from, to, dates, boardId === 'serving').filter((c) => !skipped.has(c.date))
  const [history, current] = await Promise.all([
    listAssignments(supabase, roleIds, addDays(from, -182), addDays(from, -1)),
    listAssignments(supabase, roleIds, from, to),
  ])
  const nameOf = (ref: Ref) => ('label' in ref ? ref.label : (roster.names[refKey(ref)] ?? '?'))
  const check: CheckContext = {
    roles: roles.map((r) => ({
      id: r.id,
      group: r.group_name,
      dayOffset: r.day_offset,
      candidates: (roster.candidates[r.id] ?? []).map(nameOf),
    })),
    dates: columns.map((c) => c.date),
    keep: new Set(input.replace ? [] : current.map((a) => `${a.role_id}|${a.date}`)),
    absences: roster.absences.map((a) => ({ name: roster.names[a.key] ?? a.key.slice(2), from: a.from, to: a.to })),
  }

  function refOf(cell: DraftCell) {
    return (roster.candidates[cell.roleId] ?? []).find((ref) => nameOf(ref) === cell.value)
  }

  function prompt(doc: RuleDoc) {
    const context = {
      표: BOARD_LABELS[boardId],
      기간: { from, to },
      역할: roles.map((r) => ({
        id: r.id,
        묶음: r.group_name,
        이름: r.name,
        요일차: r.day_offset,
        담당자: (roster.candidates[r.id] ?? []).map(nameOf),
        기간제한: spans
          .filter((s) => s.roleId === r.id && (s.from > from || (s.to && s.to <= to)))
          .map((s) => ({ 담당자: roster.names[s.key] ?? s.key.slice(2), 부터: s.from, 까지: s.to })),
      })),
      부재: check.absences,
      날짜: columns.map((c) => ({ date: c.date, 이름: c.label, 특별한날: c.special })),
      지난배정: history.map((a) => [a.date, a.role_id, a.value]),
      그대로둘칸: current
        .filter((a) => check.keep.has(`${a.role_id}|${a.date}`))
        .map((a) => [a.date, a.role_id, a.value]),
    }
    return maskText(`규칙 문서\n${doc.body}\n\n입력(JSON)\n${JSON.stringify(context)}`, aliases)
  }

  return { roles, current, check, aliases, refOf, prompt }
}

export type AgentBase = Awaited<ReturnType<typeof loadBase>>
export type AgentResult =
  | { ok: true; docId: string; cells: DraftCell[]; issues: CheckIssue[]; notes: string[]; base: AgentBase }
  | { ok: false; message: string; skip?: true }

export async function runAgent(supabase: SupabaseClient, input: AgentInput): Promise<AgentResult> {
  const doc = await latestRuleDoc(supabase, input.boardId)
  if (!doc) return { ok: false, message: '규칙 문서를 먼저 저장해 주세요.', skip: true }
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, message: 'AI 키가 설정되지 않았어요.' }
  const base = await loadBase(supabase, input)
  if (base.check.dates.length === 0) return { ok: true, docId: doc.id, cells: [], issues: [], notes: [], base }

  try {
    const message = await new Anthropic().beta.messages
      .stream({
        model: MODEL,
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        output_config: { effort: 'high', format: { type: 'json_schema', schema: toolInputSchema(outputSchema) } },
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: base.prompt(doc) }],
      })
      .finalMessage()
    if (message.stop_reason === 'refusal') return { ok: false, message: 'AI가 이 요청에 답하지 않았어요.' }
    if (message.stop_reason === 'max_tokens')
      return { ok: false, message: '기간이 길어서 다 만들지 못했어요. 기간을 줄여 주세요.' }
    const text = message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('')
    const output = outputSchema.safeParse(JSON.parse(text))
    if (!output.success) return { ok: false, message: 'AI 응답 형식이 맞지 않아요. 다시 해 주세요.' }
    const proposed = output.data.cells.map((c) => ({ ...c, value: unmaskText(c.value, base.aliases) }))
    const { cells, issues } = checkCells(proposed, base.check)
    const notes = output.data.notes.map((n) => unmaskText(n, base.aliases))
    return { ok: true, docId: doc.id, cells, issues, notes, base }
  } catch (error) {
    console.error('rule agent failed', error)
    if (error instanceof Anthropic.RateLimitError)
      return { ok: false, message: 'AI 요청이 몰려 있어요. 잠시 뒤 다시 해 주세요.' }
    return { ok: false, message: 'AI 응답을 받지 못했어요.' }
  }
}

export function planWrites(base: AgentBase, cells: DraftCell[], replace: boolean) {
  const current = new Map(base.current.map((a) => [`${a.role_id}|${a.date}`, a.value]))
  const proposed = new Map(cells.map((c) => [cellKey(c), c]))
  const items = cells
    .filter((cell) => current.get(cellKey(cell)) !== cell.value)
    .map((cell) => ({ role_id: cell.roleId, date: cell.date, value: cell.value, ...refColumns(base.refOf(cell)) }))
  if (replace) {
    for (const [key] of current) {
      if (proposed.has(key)) continue
      const [roleId, date] = key.split('|')
      if (base.check.dates.includes(date)) items.push({ role_id: roleId, date, value: '', ...refColumns(undefined) })
    }
  }
  return items
}

export async function recordRun(
  supabase: SupabaseClient,
  run: {
    boardId: BoardId
    docId: string
    from: string
    to: string
    cells: DraftCell[]
    issues: CheckIssue[]
    notes: string[]
    changeSet: string | null
    published: boolean
    createdBy: string | null
  },
) {
  await supabase.from('generation_runs').insert({
    rule_document_id: run.docId,
    board_id: run.boardId,
    range_from: run.from,
    range_to: run.to,
    roster: {},
    calendar: {},
    carry_in: {},
    seed: '',
    engine_version: AGENT_VERSION,
    result: run.cells,
    warnings: { issues: run.issues, notes: run.notes },
    applied_change_set: run.changeSet,
    published: run.published,
    created_by: run.createdBy,
  })
}
