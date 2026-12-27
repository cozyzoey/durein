import type { CSSProperties } from 'react'

import type { JsonValue } from '@/shared/lib/json'

import type { RichNode } from './types'

export const ALIGNS = ['left', 'center', 'right', 'justify', 'distribute'] as const
export type Align = (typeof ALIGNS)[number]

export const TABLE_LINES = ['grid', 'rows', 'dotted', 'none'] as const
export type TableLines = (typeof TABLE_LINES)[number]

export const TABLE_BOXES = ['none', 'round', 'border'] as const
export type TableBox = (typeof TABLE_BOXES)[number]

export const FONT_STEPS = ['0.8em', '0.9em', '1em', '1.15em', '1.3em', '1.5em', '1.8em', '2.2em', '2.8em'] as const

export const TEXT_COLORS = [
  { value: '#141414', label: '검정' },
  { value: '#6b6b6b', label: '회색' },
  { value: '#b3261e', label: '빨강' },
  { value: '#1d4ed8', label: '파랑' },
] as const

type Attrs = Record<string, JsonValue> | undefined

const HEX = /^#[0-9a-f]{3,8}$/i
const EM = /^\d+(\.\d+)?em$/

function positive(value: JsonValue | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function num(value: JsonValue | undefined) {
  return Math.min(positive(value), 20)
}

export function isAlign(value: unknown): value is Align {
  return typeof value === 'string' && (ALIGNS as readonly string[]).includes(value)
}

export function paragraphStyle(attrs: Attrs): CSSProperties {
  const style: CSSProperties = {}
  const align = attrs?.textAlign
  if (isAlign(align) && align !== 'left') {
    if (align === 'distribute') {
      style.textAlign = 'justify'
      style.textAlignLast = 'justify'
      style.textJustify = 'inter-character'
    } else style.textAlign = align
  }
  const inset = num(attrs?.inset)
  const hang = num(attrs?.hang)
  const indent = num(attrs?.indent)
  if (inset) style.marginLeft = `${inset}em`
  if (hang) {
    style.paddingLeft = `${hang}em`
    style.textIndent = `-${hang}em`
  } else if (indent) style.textIndent = `${indent}em`
  return style
}

export function textStyle(attrs: Attrs): CSSProperties {
  const style: CSSProperties = {}
  if (typeof attrs?.color === 'string' && HEX.test(attrs.color)) style.color = attrs.color
  if (typeof attrs?.fontSize === 'string' && EM.test(attrs.fontSize)) style.fontSize = attrs.fontSize
  return style
}

export function safeImageSrc(value: unknown) {
  return typeof value === 'string' && /^https?:\/\//.test(value) ? value : ''
}

export function imageStyle(attrs: Attrs): CSSProperties {
  const width = positive(attrs?.width) ? Math.min(100, Math.max(10, positive(attrs?.width))) : 100
  const align = attrs?.align
  return {
    display: 'block',
    width: `${width}%`,
    marginLeft: align === 'left' ? 0 : 'auto',
    marginRight: align === 'right' ? 0 : 'auto',
  }
}

export function tableLines(attrs: Attrs): TableLines {
  const value = attrs?.lines
  return typeof value === 'string' && (TABLE_LINES as readonly string[]).includes(value)
    ? (value as TableLines)
    : 'grid'
}

export function tableBox(attrs: Attrs): TableBox {
  const value = attrs?.box
  return typeof value === 'string' && (TABLE_BOXES as readonly string[]).includes(value) ? (value as TableBox) : 'none'
}

export function columnPercents(table: RichNode): number[] | null {
  const firstRow = table.content?.[0]
  const widths = (firstRow?.content ?? []).flatMap((cell) => {
    const span = positive(cell.attrs?.colspan) || 1
    const raw = cell.attrs?.colwidth
    const list = Array.isArray(raw) ? raw : []
    return Array.from({ length: span }, (_, i) => positive(list[i] as JsonValue))
  })
  if (widths.length === 0 || widths.some((w) => !w)) return null
  const total = widths.reduce((a, b) => a + b, 0)
  return widths.map((w) => Math.round((w / total) * 10000) / 100)
}

export function cssText(style: CSSProperties) {
  return Object.entries(style)
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value}`)
    .join('; ')
}

export function plainParagraph(text: string, attrs?: Record<string, JsonValue>): RichNode {
  return { type: 'paragraph', ...(attrs ? { attrs } : {}), ...(text ? { content: [{ type: 'text', text }] } : {}) }
}
