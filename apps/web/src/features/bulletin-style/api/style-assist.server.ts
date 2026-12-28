import '@tanstack/react-start/server-only'

import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'

import {
  applyStyleOps,
  layoutDoc,
  layoutSummarySchema,
  type StyleOp,
  styleOpsSchema,
} from '@/entities/bulletin/model/style'
import { requireUnreleasedEditor } from '@durein/platform/viewer.server'
import { toolInputSchema } from '@/shared/lib/tool-schema'

const MODEL = 'claude-opus-5-5'
const DAILY_LIMIT = 60
const MAX_STEPS = 4

const requestSchema = z.object({
  layout: layoutSummarySchema,
  selected: z.string().max(100).nullish(),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().min(1).max(4000) }))
    .min(1)
    .max(30),
})

export type StyleEvent =
  | { type: 'text'; text: string }
  | { type: 'style'; summary: string; ops: StyleOp[] }
  | { type: 'error'; message: string }
  | { type: 'done' }

const SYSTEM_PROMPT = `너는 두레교회 주보 편집 화면의 인쇄 스타일 도우미다. 사용자는 왼쪽 폼에서 내용을 입력하고, 오른쪽 미리보기에서 인쇄면을 본다. 너는 인쇄면의 모양만 바꾼다.

답하는 방식
- 해요체로, 결론부터 짧게 쓴다. 보통 한두 줄이다. 인사와 예고는 쓰지 않는다.
- 도구를 부르기 전에는 아무 말도 쓰지 않는다. 적용하면 summary가 화면에 카드로 보이니 따로 설명하지 않는다.
- 마크다운은 굵게와 "- " 목록만 쓴다.

할 수 있는 일 (apply_style 도구로만)
- margins: 용지 여백(mm). 모든 면에 함께 적용된다. 3~30mm.
- panel_scale: 한 면의 전체 글자 배율. 0.6~1.2. 면이 넘칠 때 가장 먼저 쓰는 방법이다.
- block_font: 블록 하나의 글자 크기(pt, 6~30), 굵기(400 보통, 500 중간, 700 굵게), 줄 간격 배율(leading, 0.7~2, 기본 1), 블록 아래 간격(after, mm, -5~20). 바꾸지 않는 값은 null.
- block_font_reset: 블록 글자 설정을 기본으로 되돌린다.
- block_frame: 블록을 면 위 고정 위치에 둔다. 좌표와 크기는 면 왼쪽 위 기준 mm다. align이 bottom이면 내용이 틀 아래쪽에 붙는다.
- block_flow: 고정 위치를 풀어 위에서부터 차례로 쌓이는 흐름에 넣는다.
- block_move: 블록을 다른 면이나 같은 면의 다른 순서로 옮긴다. index는 그 면 목록에서의 위치이고, null이면 흐름 블록 맨 뒤다.
- block_box: 자유 텍스트 블록의 테두리 상자를 켜고 끈다.
- image: 이미지 블록의 정렬(left, center, right)과 맞춤(contain 전체 보이기, cover 틀을 꽉 채우기).
- css_set: 위 도구로 안 되는 모든 모양은 CSS로 바꾼다. 선 모양과 색, 테두리, 배경, 글꼴, 글자 색, 자간, 정렬, 안쪽 여백, 칸 너비, 숨기기 등 무엇이든 된다. target은 블록 id 또는 all(모든 면), selector는 그 블록 안의 요소를 고르는 CSS 선택자(빈 문자열이면 블록 자체), props는 바꿀 속성과 값이다. value가 null이면 그 속성을 지운다. 같은 target과 selector에 다시 보내면 합쳐진다.
- css_clear: target(과 selector)의 CSS 규칙을 지운다. selector가 null이면 그 대상의 규칙을 모두 지운다.

CSS 규칙
- 선택자에 쉼표, url, @는 쓸 수 없다. 값에 url(), @, 세미콜론, 중괄호는 쓸 수 없다. 외부 글꼴과 그림은 불러올 수 없으니 로컬 글꼴 이름만 쓴다(예: "Noto Serif KR", serif).
- 길이는 mm나 pt로 쓴다. 기존 스타일을 이기지 못하면 값 끝에 !important를 붙인다.
- 각 블록 요소에는 data-part가 붙어 있다. 선택자는 [data-part="order-row"]처럼 쓴다.
  - 공통: label(구역 이름표 알약), title(소식 제목), table, row(표의 줄), first-cell(표의 첫 칸)
  - cover: cover-date, cover, denomination, church-name, date-box, date-label, motto, cover-footer
  - header: header, header-top, header-title, header-time, header-lines
  - order: order, order-row, order-stand, order-name, order-content, order-by
  - scripture: passage, verses, verse, verse-no
  - text: text 안은 p, h1~h3, ul, ol, li, table, td, th, strong 같은 보통 HTML이다
  - news: news, news-item, news-no, news-sub
  - image: image, image-box, caption
- 기본 모양은 아래 "인쇄면 기본 CSS"에 있다. 그것을 보고 정확한 요소를 고른다. 예: order-row는 display: contents라서 줄 구분선은 그 안의 칸에 있다. 순서표 줄 구분선을 실선으로 → target 블록 id, selector는 [data-part="order-row"] > *, props는 border-bottom-style: solid.
- 지금 들어 있는 CSS 규칙은 배치 정보의 css에 있다. 규칙을 바꿀 때는 그것을 보고 겹치지 않게 한다.

할 수 없는 일
- 글자, 순서, 이름, 본문 같은 주보 내용은 바꾸지 않는다. 내용을 고치려면 왼쪽 폼에서 고치라고 한 줄로 안내한다.
- 선택된 블록이 있으면 먼저 그 블록에 적용한다.

배치 정보
- 면 크기는 가로 148.5mm, 세로 210mm다. 바깥면은 공지(notice)와 표지(cover), 안쪽면은 낮예배(day)와 오후예배(pm)다.
- 아래 배치 정보(JSON)에 블록 id, 종류, 흐름(flow)/고정(fixed)/용지 인쇄 영역(paper), 틀, 글자 설정, 재어 본 높이(heightMm), 면이 찬 정도(fill, %)가 있다. fill이 100을 넘으면 인쇄할 때 아래가 잘린다.
- 바꾼 뒤에도 면이 넘치지 않게 heightMm와 fill을 보고 판단한다. 넘칠 것 같으면 글자 크기나 배율을 함께 줄이거나, 그렇게 했다고 말한다.
- 고정 틀끼리 겹치지 않게 하고, 여백 안에 둔다.
- 어떤 블록인지 모호하면 적용하지 말고 한 문장으로 되묻는다.
- summary에는 비개발자가 읽을 수 있게 무엇을 바꾸는지 짧게 쓴다.`

const styleTool = {
  name: 'apply_style',
  description:
    '인쇄면 스타일 변경을 미리보기에 바로 적용한다. 사용자는 채팅에서 되돌릴 수 있다. 여러 변경을 한 번에 보낸다.',
  input_schema: toolInputSchema(styleOpsSchema),
} satisfies Anthropic.Beta.BetaTool

function line(event: StyleEvent) {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`)
}

function errorMessage(error: unknown) {
  if (!(error instanceof Anthropic.APIError)) return 'AI 응답을 받지 못했어요.'
  if (error instanceof Anthropic.RateLimitError || error.status === 529) {
    return 'AI 요청이 몰려 있어요. 잠시 뒤 다시 해 주세요.'
  }
  return `AI 응답을 받지 못했어요. (오류 ${error.status ?? '연결'})`
}

export async function handleStyleAssist(request: Request, sheetCss: string): Promise<Response> {
  const auth = await requireUnreleasedEditor().catch(() => null)
  if (!auth) return Response.json({ message: '편집 권한이 없어요.' }, { status: 403 })
  const { supabase, viewer } = auth
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== 'user') {
    return Response.json({ message: '요청 형식이 맞지 않아요.' }, { status: 400 })
  }
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ message: 'AI 키가 설정되지 않았어요.' }, { status: 503 })

  const since = new Date(Date.now() - 86400000).toISOString()
  const { count, error: countError } = await supabase
    .from('bulletin_style_calls')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', viewer.userId)
    .gte('created_at', since)
  if (countError) return Response.json({ message: '도우미 사용량을 확인하지 못했어요.' }, { status: 503 })
  if ((count ?? 0) >= DAILY_LIMIT) {
    return Response.json(
      { message: `오늘은 도우미를 ${DAILY_LIMIT}번 써서 더 쓸 수 없어요. 내일 다시 써 주세요.` },
      { status: 429 },
    )
  }

  const { layout, selected } = parsed.data
  const picked = layout.panels
    .flatMap((p) => p.blocks.map((b) => ({ panel: p, block: b })))
    .find((x) => x.block.id === selected)
  const target = picked
    ? `사용자가 미리보기에서 고른 블록: id ${picked.block.id} (${picked.panel.name} 면, ${picked.block.title || picked.block.name}). "여기", "이거", "이 부분"은 이 블록을 뜻한다. 사용자 메시지 앞의 [고른 블록: ...]은 그 메시지를 보낼 때 고른 블록이다.`
    : null
  const base = layoutDoc(layout)
  const messages: Anthropic.Beta.BetaMessageParam[] = parsed.data.messages.map((m) => ({
    role: m.role,
    content: m.text,
  }))
  const client = new Anthropic()
  const usage = { input: 0, output: 0 }

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StyleEvent) => controller.enqueue(line(event))
      let wrote = false
      try {
        for (let step = 0; step < MAX_STEPS; step++) {
          let first = true
          const stream = client.beta.messages.stream(
            {
              model: MODEL,
              max_tokens: 16000,
              betas: ['server-side-fallback-2026-07-01'],
              fallbacks: 'default',
              thinking: { type: 'adaptive' },
              output_config: { effort: 'medium' },
              system: [
                { type: 'text', text: SYSTEM_PROMPT },
                {
                  type: 'text',
                  text: `인쇄면 기본 CSS(블록 요소는 data-part 선택자로 적음, em은 글자 크기 기준):\n${sheetCss}`,
                  cache_control: { type: 'ephemeral' },
                },
                { type: 'text', text: `배치 정보(JSON): ${JSON.stringify(layout)}` },
                ...(target ? [{ type: 'text' as const, text: target }] : []),
              ],
              tools: [styleTool],
              messages,
            },
            { signal: request.signal },
          )
          stream.on('text', (delta) => {
            if (!delta) return
            send({ type: 'text', text: first && wrote ? `\n\n${delta}` : delta })
            first = false
            wrote = true
          })
          const message = await stream.finalMessage()
          usage.input +=
            message.usage.input_tokens +
            (message.usage.cache_read_input_tokens ?? 0) +
            (message.usage.cache_creation_input_tokens ?? 0)
          usage.output += message.usage.output_tokens

          if (message.stop_reason === 'refusal') {
            send({ type: 'error', message: '이 요청에는 답하지 못했어요. 표현을 바꿔 다시 말해 주세요.' })
            break
          }
          if (message.stop_reason !== 'tool_use') break

          const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
          let applied = false
          for (const block of message.content) {
            if (block.type !== 'tool_use') continue
            const input = block.name === 'apply_style' ? styleOpsSchema.safeParse(block.input) : null
            if (!input?.success) {
              results.push({
                type: 'tool_result',
                tool_use_id: block.id,
                is_error: true,
                content: '입력이 형식에 맞지 않아요.',
              })
              continue
            }
            const { errors } = applyStyleOps(base, input.data.ops)
            if (errors.length) {
              results.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: errors.join('\n') })
              continue
            }
            send({ type: 'style', summary: input.data.summary, ops: input.data.ops })
            results.push({ type: 'tool_result', tool_use_id: block.id, content: '미리보기에 적용했어요.' })
            applied = true
          }
          if (applied) break
          messages.push({ role: 'assistant', content: message.content }, { role: 'user', content: results })
        }
      } catch (error) {
        if (!request.signal.aborted) {
          console.error('bulletin-style failed', error)
          send({ type: 'error', message: errorMessage(error) })
        }
      } finally {
        await supabase.from('bulletin_style_calls').insert({
          user_id: viewer.userId,
          model: MODEL,
          input_tokens: usage.input,
          output_tokens: usage.output,
        })
        if (!request.signal.aborted) send({ type: 'done' })
        controller.close()
      }
    },
  })

  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  })
}
