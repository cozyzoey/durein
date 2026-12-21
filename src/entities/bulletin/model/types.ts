import type { z } from 'zod'

import type { JsonValue } from '@/shared/lib/json'

import type * as schema from './schema'

export const PANEL_KEYS = ['notice', 'cover', 'day', 'pm'] as const
export type PanelKey = (typeof PANEL_KEYS)[number]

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

export type RichNode = {
  type: string
  text?: string
  attrs?: Record<string, JsonValue>
  marks?: { type: string; attrs?: Record<string, JsonValue> }[]
  content?: RichNode[]
}

export type CoverBlock = z.infer<typeof schema.coverBlockSchema>
export type HeaderBlock = z.infer<typeof schema.headerBlockSchema>
export type OrderRow = z.infer<typeof schema.orderRowSchema>
export type OrderBlock = z.infer<typeof schema.orderBlockSchema>
export type Passage = z.infer<typeof schema.passageSchema>
export type ScriptureBlock = z.infer<typeof schema.scriptureBlockSchema>
export type TextBlock = z.infer<typeof schema.textBlockSchema>
export type RosterRow = z.infer<typeof schema.rosterRowSchema>
export type RosterBlock = z.infer<typeof schema.rosterBlockSchema>
export type NewsItem = z.infer<typeof schema.newsItemSchema>
export type NewsBlock = z.infer<typeof schema.newsBlockSchema>
export type ScheduleRow = z.infer<typeof schema.scheduleRowSchema>
export type ScheduleBlock = z.infer<typeof schema.scheduleBlockSchema>
export type ReservedBlock = z.infer<typeof schema.reservedBlockSchema>
export type ImageBlock = z.infer<typeof schema.imageBlockSchema>
export type Frame = z.infer<typeof schema.frameSchema>
export type Font = z.infer<typeof schema.fontSchema>
export type Margins = z.infer<typeof schema.marginsSchema>
export type Block = z.infer<typeof schema.blockSchema>
export type BlockType = Block['type']
export type BulletinDoc = z.infer<typeof schema.docSchema>

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  cover: '표지',
  header: '제목줄',
  order: '예배 순서표',
  scripture: '성경 본문',
  text: '자유 텍스트',
  roster: '섬김·봉사 표',
  news: '교회소식',
  schedule: '예배시간 표',
  reserved: '용지 인쇄 영역',
  image: '이미지',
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
  reserved: '용지에 이미 인쇄된 자리, 인쇄 안 함',
  image: '약도, 포스터, 사진',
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

export type BulletinTemplate = {
  id: string
  name: string
  doc: BulletinDoc
  updated_at: string
}
