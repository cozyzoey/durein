import '@tanstack/react-start/server-only'

import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'

import { listAssignments } from '@/entities/duty/api/queries'
import { BOARD_LABELS, isBoardId } from '@/entities/duty/model/types'
import { refKey, ruleSpecSchema } from '@/entities/rule-spec/model/schema'
import { requireEditor } from '@/entities/viewer/api/viewer.server'
import { addDays, isIsoDate, seoulToday } from '@/shared/lib/dates'

import { type ChangeSet, changesSchema, type DateInfo, toChangeSet } from '../model/changes'
import { maskSpec, proposalSchema, toRuleSpec } from '../model/proposal'
import { toolInputSchema } from '../model/tool-schema'
import { type Alias, buildAliases, createUnmaskStream, maskRef, maskText } from '../model/pseudonym'
import { loadRoster } from './build-inputs'

const MODEL = 'claude-opus-5-5'
const DAILY_LIMIT = 40
const MAX_STEPS = 5

const requestSchema = z.object({
  boardId: z.string(),
  spec: z.unknown(),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().min(1).max(4000) }))
    .min(1)
    .max(30),
})

export type AssistEvent =
  | { type: 'text'; text: string }
  | { type: 'proposal'; spec: z.infer<typeof ruleSpecSchema>; summary: string; unsupported: string[] }
  | { type: 'changes'; changes: ChangeSet }
  | { type: 'error'; message: string }
  | { type: 'done' }

const SYSTEM_PROMPT = `너는 두레교회 앱 "두레인"의 도우미다. 지금 사용자는 섬김표 또는 봉사표를 고치는 편집자다.

답하는 방식
- 해요체로, 결론부터 쓴다. 첫 줄이 곧 답이다. 인사, 질문 되풀이, "확인해 볼게요" 같은 예고, 맺음 인사는 쓰지 않는다.
- 보통 세 줄 안에 끝낸다. 길어도 짧은 문단 하나와 목록 하나를 넘기지 않는다. 묻지 않은 배경 설명은 뺀다.
- 항목이 둘 이상이면 "- " 목록으로 나눈다. 한 항목은 한 줄이다. 날짜별 배정은 "- 12월 21일: **P01**"처럼 날짜를 앞에 둔다. 순서가 중요할 때만 번호 목록을 쓴다.
- 꼭 봐야 할 사람, 날짜, 값만 **굵게** 한다. 한 답에 서너 개를 넘기지 않는다.
- 마크다운은 굵게, 목록, 번호 목록만 쓴다. 제목(#), 표, 코드 블록, 인용, 구분선은 쓰지 않는다.
- 주의할 점이 있으면 마지막 줄에 "참고:"로 한 줄만 쓴다.
- 도구를 부르기 전에는 아무 말도 쓰지 않는다.
- 제안 카드나 변경 카드를 띄울 때는 카드에 나오는 내용을 답에 되풀이하지 않는다. 무엇을 제안했는지 한 줄, 필요하면 주의할 점 한 줄만 쓴다.

할 수 있는 일
1. 규칙 만들기와 고치기: 사용자가 배정 규칙을 말로 설명하면 아래 규칙 형식으로 옮겨 propose_rules 도구로 제안한다.
2. 배정 조회: "다음 달 기도 누구야" 같은 질문에는 get_assignments 도구로 이 표의 배정을 읽어서 답한다.
3. 표 직접 고치기: 칸 값 바꾸기, 역할별 후보 추가와 제거, 날짜 공개와 공개 취소, 날짜 이름(특별 날짜 열)과 비우기 표시, 역할 추가와 이름, 묶음, 자동 배정 여부 수정은 propose_changes 도구로 제안한다. 사용자가 화면에서 "적용"을 눌러야 반영된다. 역할 삭제는 할 수 없으니 화면에서 직접 하라고 안내한다.
4. 앱 사용법 같은 일반 질문에 답한다. 모르는 기능은 지어내지 말고 모른다고 말한다.

사람 이름
- 사람과 단위(팀, 부서, 구역) 이름은 개인정보 보호를 위해 P01, U01 같은 별칭으로 바뀌어 전달된다. 답할 때도 별칭을 그대로 쓴다. 화면에서 실명으로 바뀐다.
- 별칭의 실명을 추측하거나 묻지 않는다.

규칙 형식 (엔진이 해석하는 방식)
- 엔진은 표의 날짜(보통 주일)를 차례로 돌며 역할마다 칸을 채운다. 같은 규칙과 같은 시드면 결과가 언제나 같다.
- roles: 역할마다 하나. roleId는 아래 역할 목록의 id를 그대로 쓴다. 자동 배정 대상이 아닌 역할도 목록에 있으면 manual로 둔다.
- method
  - manual: 자동으로 채우지 않는다.
  - rotation: pool 순서대로 한 명씩 돌아간다. 지난 배정에서 이어서 돈다. 부재 기간인 사람은 건너뛴다.
  - balanced: 지금까지 맡은 횟수가 적은 사람, 그다음 오래 쉰 사람을 먼저 고른다. minGapWeeks 주 안에 다시 맡지 않는다. 같은 날 다른 역할을 맡은 사람은 고르지 않는다(allowSameDayWith에 적은 역할은 예외).
  - fixed: pool의 첫 번째가 항상 맡는다.
  - derived: derivedFrom.roleId 역할이 같은 날 고른 순번에서 offset만큼 뒤의 사람을 그 역할의 pool에서 고른다. 예: 기도 = 사회 다음 사람이면 offset 1.
- pool: {kind:"candidates"}는 설정 화면의 후보 목록(순서 포함)을 쓴다. 순서를 바꾸거나 일부만 쓰려면 {kind:"explicit", refs:[...]}로 직접 나열한다. refs 항목은 {person:"P01"}, {unit:"U01"}, {label:"글자"} 중 하나다.
- derivedFrom: derived일 때만 {roleId, offset}, 아니면 null.
- minGapWeeks: balanced와 rotation에서 다시 맡기까지 최소 주 수. 없으면 0.
- calendarRules: RFC 5545 RRULE 본문(DTSTART 없이, 예: FREQ=MONTHLY;BYDAY=-1SU는 매달 마지막 주일)에 맞는 날에는 value 글자를 칸에 넣는다(빈 글자면 비운다). advance가 true면 그날도 순번을 넘긴다.
- exceptions: 특정 날짜(YYYY-MM-DD)에 action "skip"은 칸을 비우고, "value"는 value 글자를 넣는다. roleIds가 null이면 모든 역할에 적용한다.
- 부재(휴가 등)는 규칙이 아니라 후보 관리 화면의 부재 기간으로 넣는다고 안내한다.

엔진이 못 하는 것
- 두 사람을 같은 날 짝으로 배정, 한 달 최대 횟수, 특정 사람만 특정 주차나 요일 제외 같은 규칙은 아직 표현할 수 없다.
- 이런 요청은 비슷하게 끼워 맞추지 말고 unsupported에 한 줄씩 적고, 답변에서도 지금은 안 된다고 분명히 말한다.

제안하는 방법
- 규칙이 바뀌는 요청이면 propose_rules를 한 번 부르고, 무엇이 바뀌는지 한 줄로 알린다.
- propose_rules의 spec에는 바꾸지 않는 역할까지 포함한 전체 규칙을 넣는다. 현재 규칙에서 출발해 필요한 곳만 바꾼다.
- summary에는 제안한 규칙 전체를 비개발자가 읽을 수 있게 역할마다 한 줄로 쓴다.
- 요청이 모호하면 제안하지 말고 한 문장으로 되묻는다. 고를 수 있는 답이 있으면 목록으로 보여 준다.
- 도구가 오류를 돌려주면 고쳐서 다시 부른다.

표를 직접 고치는 방법
- 규칙을 바꿔 앞으로의 배정을 다시 만드는 일과, 지금 칸이나 설정을 바로 고치는 일을 구분한다. 특정 날짜, 특정 칸, 후보, 공개처럼 콕 집어 고치는 요청이면 propose_changes를 쓴다.
- 칸 값을 바꾸기 전에는 get_assignments로 지금 값을 읽고, 같은 표기 방식(구분 기호, 띄어쓰기)을 따른다. 사람은 별칭으로 적는다. 칸을 비우려면 value를 빈 글자로 둔다.
- 맞바꾸기는 두 칸을 함께 바꾼다.
- 공개된 날짜의 칸을 바꾸면 이미 본 사람이 있을 수 있다고 "참고:" 한 줄로 짚는다.
- 바꿀 것만 넣고, 해당 없는 목록은 빈 배열로 둔다. dates의 label과 skip은 바꾸지 않으면 null이다. label을 빈 글자로 두면 이름을 지운다. roles의 update는 바꾸지 않는 값도 지금 값 그대로 넣는다. add는 roleId를 null로 둔다.
- summary에는 무엇을 바꾸는지 비개발자가 읽을 수 있게 짧게 쓴다.
- 요청이 모호하면 제안하지 말고 한 문장으로 되묻는다. 고를 수 있는 답이 있으면 목록으로 보여 준다.`

const proposeTool = {
  name: 'propose_rules',
  description: '배정 규칙 전체를 제안한다. 화면에 제안 카드와 미리보기가 표시되고, 사용자가 확인한 뒤 저장한다.',
  strict: true,
  input_schema: toolInputSchema(proposalSchema),
} satisfies Anthropic.Beta.BetaTool

const assignmentsInput = z.strictObject({ from: z.string(), to: z.string() })

const assignmentsTool = {
  name: 'get_assignments',
  description: '이 표의 배정을 날짜 범위(YYYY-MM-DD, 최대 400일)로 읽는다. 날짜, 역할 id, 값 목록을 돌려준다.',
  strict: true,
  input_schema: toolInputSchema(assignmentsInput),
} satisfies Anthropic.Beta.BetaTool

const changesTool = {
  name: 'propose_changes',
  description:
    '표의 칸, 후보, 공개 상태, 날짜, 역할을 바로 고치는 변경을 제안한다. 화면에 바뀌는 내용 카드가 표시되고, 사용자가 적용을 눌러야 반영된다.',
  strict: true,
  input_schema: toolInputSchema(changesSchema),
} satisfies Anthropic.Beta.BetaTool

async function latestSpec(supabase: Awaited<ReturnType<typeof requireEditor>>['supabase'], boardId: string) {
  const { data } = await supabase
    .from('rule_specs')
    .select('spec')
    .eq('board_id', boardId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data?.spec ?? null
}

async function loadAliases(supabase: Awaited<ReturnType<typeof requireEditor>>['supabase'], today: string) {
  const [{ data: people }, { data: units }] = await Promise.all([
    supabase.from('people').select('id, name'),
    supabase.from('units').select('id, unit_names(name, valid_from)'),
  ])
  const entries = [
    ...(people ?? []).map((p) => ({ ref: { person: p.id as string }, name: p.name as string })),
    ...((units ?? []) as { id: string; unit_names: { name: string; valid_from: string }[] }[]).flatMap((u) => {
      const names = [...u.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))
      const current = names.find((n) => n.valid_from <= today) ?? names.at(-1)
      return current ? [{ ref: { unit: u.id }, name: current.name }] : []
    }),
  ]
  return buildAliases(entries)
}

function line(event: AssistEvent) {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`)
}

export async function handleAssist(request: Request): Promise<Response> {
  const auth = await requireEditor().catch(() => null)
  if (!auth) return Response.json({ message: '편집 권한이 없어요.' }, { status: 403 })
  const { supabase, viewer } = auth
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !isBoardId(parsed.data.boardId) || parsed.data.messages.at(-1)?.role !== 'user') {
    return Response.json({ message: '요청 형식이 맞지 않아요.' }, { status: 400 })
  }
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ message: 'AI 키가 설정되지 않았어요.' }, { status: 503 })

  const since = new Date(Date.now() - 86400000).toISOString()
  const { count } = await supabase
    .from('rule_assist_calls')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', viewer.userId)
    .gte('created_at', since)
  if ((count ?? 0) >= DAILY_LIMIT) {
    return Response.json(
      { message: `오늘은 도우미를 ${DAILY_LIMIT}번 써서 더 쓸 수 없어요. 내일 다시 써 주세요.` },
      { status: 429 },
    )
  }

  const boardId = parsed.data.boardId
  const today = seoulToday()
  const [{ roles, roster }, aliases] = await Promise.all([
    loadRoster(supabase, boardId, today),
    loadAliases(supabase, today),
  ])
  const roleIds = roles.map((r) => r.id)
  const current = ruleSpecSchema.safeParse(parsed.data.spec ?? (await latestSpec(supabase, boardId)))
  const context = buildContext({
    board: BOARD_LABELS[boardId],
    today,
    roles: roles.map((r) => ({
      id: r.id,
      name: `${r.group_name} ${r.name}`,
      roleName: r.name,
      groupName: r.group_name,
      scheduled: r.scheduled,
      auto: r.scheduled && !r.valid_to,
      candidates: (roster.candidates[r.id] ?? []).map((ref) => maskRef(ref, aliases)),
    })),
    spec: current.success ? maskSpec(current.data, aliases) : null,
    aliases,
  })

  const messages: Anthropic.Beta.BetaMessageParam[] = parsed.data.messages.map((m) => ({
    role: m.role,
    content: maskText(m.text, aliases),
  }))

  const client = new Anthropic()
  const usage = { input: 0, output: 0 }

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AssistEvent) => controller.enqueue(line(event))
      let wrote = false
      const sendText = (text: string, breakBefore: boolean) => {
        if (!text) return
        send({ type: 'text', text: breakBefore && wrote ? `\n\n${text}` : text })
        wrote = true
      }
      try {
        for (let step = 0; step < MAX_STEPS; step++) {
          const unmask = createUnmaskStream(aliases)
          let first = true
          const stream = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: 32000,
              betas: ['server-side-fallback-2026-07-01'],
              fallbacks: 'default',
              thinking: { type: 'adaptive' },
              output_config: { effort: 'high' },
              system: [
                { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
                { type: 'text', text: context },
              ],
              tools: [proposeTool, assignmentsTool, changesTool],
              messages,
            },
            { signal: request.signal },
          )
          stream.on('text', (delta) => {
            const text = unmask.push(delta)
            if (!text) return
            sendText(text, first)
            first = false
          })
          const message = await stream.finalMessage()
          sendText(unmask.flush(), first)
          usage.input +=
            message.usage.input_tokens +
            (message.usage.cache_read_input_tokens ?? 0) +
            (message.usage.cache_creation_input_tokens ?? 0)
          usage.output += message.usage.output_tokens

          if (message.stop_reason === 'refusal') {
            send({ type: 'error', message: '이 요청에는 답하지 못했어요. 표현을 바꿔 다시 물어봐 주세요.' })
            break
          }
          if (message.stop_reason !== 'tool_use') break

          const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
          let proposed = false
          for (const block of message.content) {
            if (block.type !== 'tool_use') continue
            if (block.name === 'propose_rules') {
              const input = proposalSchema.safeParse(block.input)
              const converted = input.success ? toRuleSpec(input.data, aliases, roleIds) : null
              if (converted?.ok) {
                send({
                  type: 'proposal',
                  spec: converted.spec,
                  summary: converted.summary,
                  unsupported: converted.unsupported,
                })
                results.push({ type: 'tool_result', tool_use_id: block.id, content: '제안을 화면에 보여 줬어요.' })
                proposed = true
              } else {
                const errors = converted ? converted.errors : ['입력이 형식에 맞지 않아요.']
                results.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: errors.join('\n') })
              }
            } else if (block.name === 'propose_changes') {
              const input = changesSchema.safeParse(block.input)
              const converted = input.success ? await toChanges(input.data) : null
              if (converted?.ok) {
                send({ type: 'changes', changes: converted.changes })
                results.push({ type: 'tool_result', tool_use_id: block.id, content: '변경 카드를 화면에 보여 줬어요.' })
                proposed = true
              } else {
                const errors = converted ? converted.errors : ['입력이 형식에 맞지 않아요.']
                results.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: errors.join('\n') })
              }
            } else if (block.name === 'get_assignments') {
              results.push({ type: 'tool_result', tool_use_id: block.id, ...(await readAssignments(block.input)) })
            } else {
              results.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: '모르는 도구예요.' })
            }
          }
          if (proposed) break
          messages.push({ role: 'assistant', content: message.content }, { role: 'user', content: results })
        }
      } catch (error) {
        if (!request.signal.aborted) {
          console.error('rule-assist failed', error)
          send({ type: 'error', message: errorMessage(error) })
        }
      } finally {
        await supabase.from('rule_assist_calls').insert({
          user_id: viewer.userId,
          board_id: boardId,
          model: MODEL,
          input_tokens: usage.input,
          output_tokens: usage.output,
        })
        if (!request.signal.aborted) send({ type: 'done' })
        controller.close()
      }
    },
  })

  async function toChanges(input: z.infer<typeof changesSchema>) {
    const cellDates = input.cells
      .map((c) => c.date)
      .filter(isIsoDate)
      .sort()
    const allDates = [
      ...new Set(
        [...cellDates, ...input.status.map((s) => s.date), ...input.dates.map((d) => d.date)].filter(isIsoDate),
      ),
    ]
    const [assignments, { data: dateRows }] = await Promise.all([
      cellDates.length
        ? listAssignments(supabase, roleIds, cellDates[0], cellDates[cellDates.length - 1])
        : Promise.resolve([]),
      allDates.length
        ? supabase.from('duty_dates').select('date, status, label, skip').eq('board_id', boardId).in('date', allDates)
        : Promise.resolve({ data: [] }),
    ])
    const names = new Map(Object.entries(roster.names))
    for (const a of aliases) if (!names.has(refKey(a.ref))) names.set(refKey(a.ref), a.name)
    return toChangeSet(input, {
      aliases,
      roles: new Map(roles.map((r) => [r.id, { name: r.name, groupName: r.group_name, scheduled: r.scheduled }])),
      current: new Map(assignments.map((a) => [`${a.role_id}|${a.date}`, a.value])),
      dates: new Map(((dateRows ?? []) as ({ date: string } & DateInfo)[]).map(({ date, ...info }) => [date, info])),
      candidates: new Map(Object.entries(roster.candidates)),
      names,
    })
  }

  async function readAssignments(raw: unknown): Promise<{ content: string; is_error?: boolean }> {
    const input = assignmentsInput.safeParse(raw)
    if (!input.success || !isIsoDate(input.data.from) || !isIsoDate(input.data.to) || input.data.from > input.data.to) {
      return { content: '날짜는 YYYY-MM-DD 형식이고 시작이 끝보다 앞이어야 해요.', is_error: true }
    }
    if (addDays(input.data.from, 400) < input.data.to)
      return { content: '한 번에 400일까지만 읽을 수 있어요.', is_error: true }
    const rows = await listAssignments(supabase, roleIds, input.data.from, input.data.to)
    const list = rows
      .filter((r) => r.value)
      .map((r) => ({ date: r.date, roleId: r.role_id, value: maskText(r.value, aliases) }))
    return { content: list.length ? JSON.stringify(list) : '이 기간에는 배정이 없어요.' }
  }

  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function errorMessage(error: unknown) {
  if (!(error instanceof Anthropic.APIError)) return 'AI 응답을 받지 못했어요.'
  if (error instanceof Anthropic.RateLimitError || error.status === 529) {
    return 'AI 요청이 몰려 있어요. 잠시 뒤 다시 해 주세요.'
  }
  return `AI 응답을 받지 못했어요. (오류 ${error.status ?? '연결'})`
}

function buildContext(input: {
  board: string
  today: string
  roles: {
    id: string
    name: string
    roleName: string
    groupName: string
    scheduled: boolean
    auto: boolean
    candidates: unknown[]
  }[]
  spec: unknown
  aliases: Alias[]
}) {
  return maskText(
    [
      `표: ${input.board}`,
      `오늘: ${input.today}`,
      `역할 목록(JSON): ${JSON.stringify(input.roles)}`,
      `현재 편집 중인 규칙(JSON): ${input.spec ? JSON.stringify(input.spec) : '없음'}`,
    ].join('\n'),
    input.aliases,
  )
}
