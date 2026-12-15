import { z } from 'zod'

export const PANEL_KEYS = ['notice', 'cover', 'day', 'pm'] as const
export const panelKeySchema = z.enum(PANEL_KEYS)
export type PanelKey = z.infer<typeof panelKeySchema>

export const PANEL_LABELS: Record<PanelKey, string> = {
  notice: '공지',
  cover: '표지',
  day: '낮예배',
  pm: '오후예배',
}

export const SIDES = [
  { key: 'outside', label: '바깥면', description: '접었을 때 겉', panels: ['notice', 'cover'] },
  { key: 'inside', label: '안쪽면', description: '펼쳤을 때 안', panels: ['day', 'pm'] },
] as const satisfies ReadonlyArray<{
  key: string
  label: string
  description: string
  panels: readonly [PanelKey, PanelKey]
}>

export type SideKey = (typeof SIDES)[number]['key']

export const READ_ORDER: PanelKey[] = ['cover', 'day', 'pm', 'notice']

const id = z.string().min(1)
const text = z.string().default('')

export const coverBlockSchema = z.object({
  id,
  type: z.literal('cover'),
  denomination: text,
  churchName: text,
  dateLabel: text,
  issueLabel: text,
  motto: text,
  footer: text,
})

export const headerBlockSchema = z.object({
  id,
  type: z.literal('header'),
  title: text,
  time: text,
  lines: text,
})

export const orderRowSchema = z.object({
  id,
  stand: z.boolean().default(false),
  name: text,
  content: text,
  by: text,
})

export const orderBlockSchema = z.object({
  id,
  type: z.literal('order'),
  rows: z.array(orderRowSchema).default([]),
})

export const passageSchema = z.object({
  id,
  label: text,
  verses: text,
})

export const scriptureBlockSchema = z.object({
  id,
  type: z.literal('scripture'),
  passages: z.array(passageSchema).default([]),
})

export type RichNode = {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: RichNode[]
}

export const richDocSchema: z.ZodType<RichNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z
      .array(z.object({ type: z.string(), attrs: z.record(z.string(), z.unknown()).optional() }))
      .optional(),
    content: z.array(richDocSchema).optional(),
  }),
)

export const textBlockSchema = z.object({
  id,
  type: z.literal('text'),
  content: richDocSchema,
  boxed: z.boolean().default(false),
})

export const rosterRowSchema = z.object({
  id,
  role: text,
  d1: text,
  p1: text,
  d2: text,
  p2: text,
})

export const rosterBlockSchema = z.object({
  id,
  type: z.literal('roster'),
  label: text,
  boardId: z.enum(['serving', 'volunteer']).optional(),
  rows: z.array(rosterRowSchema).default([]),
})

export const newsItemSchema = z.object({ id, text })

export const newsBlockSchema = z.object({
  id,
  type: z.literal('news'),
  title: text,
  items: z.array(newsItemSchema).default([]),
})

export const scheduleRowSchema = z.object({
  id,
  name: text,
  time: text,
  place: text,
})

export const scheduleBlockSchema = z.object({
  id,
  type: z.literal('schedule'),
  title: text,
  rows: z.array(scheduleRowSchema).default([]),
})

export const blockSchema = z.discriminatedUnion('type', [
  coverBlockSchema,
  headerBlockSchema,
  orderBlockSchema,
  scriptureBlockSchema,
  textBlockSchema,
  rosterBlockSchema,
  newsBlockSchema,
  scheduleBlockSchema,
])

export const docSchema = z.object({
  version: z.literal(1),
  panels: z.object({
    notice: z.array(blockSchema),
    cover: z.array(blockSchema),
    day: z.array(blockSchema),
    pm: z.array(blockSchema),
  }),
  scale: z
    .object({
      notice: z.number(),
      cover: z.number(),
      day: z.number(),
      pm: z.number(),
    })
    .default({ notice: 1, cover: 1, day: 1, pm: 1 }),
})

export type CoverBlock = z.infer<typeof coverBlockSchema>
export type HeaderBlock = z.infer<typeof headerBlockSchema>
export type OrderRow = z.infer<typeof orderRowSchema>
export type OrderBlock = z.infer<typeof orderBlockSchema>
export type Passage = z.infer<typeof passageSchema>
export type ScriptureBlock = z.infer<typeof scriptureBlockSchema>
export type TextBlock = z.infer<typeof textBlockSchema>
export type RosterRow = z.infer<typeof rosterRowSchema>
export type RosterBlock = z.infer<typeof rosterBlockSchema>
export type NewsItem = z.infer<typeof newsItemSchema>
export type NewsBlock = z.infer<typeof newsBlockSchema>
export type ScheduleRow = z.infer<typeof scheduleRowSchema>
export type ScheduleBlock = z.infer<typeof scheduleBlockSchema>
export type Block = z.infer<typeof blockSchema>
export type BlockType = Block['type']
export type BulletinDoc = z.infer<typeof docSchema>

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  cover: '표지',
  header: '제목줄',
  order: '예배 순서표',
  scripture: '성경 본문',
  text: '자유 텍스트',
  roster: '섬김·봉사 표',
  news: '교회소식',
  schedule: '예배시간 표',
}

export const BLOCK_TYPE_DESCRIPTIONS: Record<BlockType, string> = {
  cover: '교회 이름, 날짜·호수, 표어',
  header: '예배 이름, 시간, 사회·설교',
  order: '기립 표시, 행 추가·이동',
  scripture: '붙여넣으면 절 번호로 나눠요',
  text: '테두리 상자, 가운데 정렬, 목록',
  roster: '섬김표·봉사표에서 불러오기',
  news: '번호 목록, 들여쓴 하위 항목',
  schedule: '예배 이름, 시간, 장소',
}

export type Bulletin = {
  id: string
  date: string
  issue: string
  status: 'draft' | 'published'
  current_version_id: string | null
  created_at: string
  updated_at: string
}

export type BulletinDraft = {
  bulletin_id: string
  doc: BulletinDoc
  revision: number
  updated_at: string
}

export type BulletinVersion = {
  id: string
  bulletin_id: string
  version_no: number
  doc: BulletinDoc
  pdf_path: string | null
  published_at: string
  published_by_name: string | null
}
