import { z } from 'zod'

import { clearCssRules, type CssRule, cssRuleError, cssRuleSchema, setCssRule } from './custom-css'

import { findBlock, insertBlock, removeBlock, setScale, updateBlock } from './doc'
import { clampFrame, marginsOf, PANEL_H, PANEL_W, setFont, setFrame, setMargins } from './layout'
import { DOC_VERSION } from './migrate'
import { fontSchema, frameSchema, marginsSchema } from './schema'
import {
  BLOCK_TYPE_LABELS,
  type Block,
  type BlockType,
  type BulletinDoc,
  type Font,
  type Frame,
  type Margins,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
} from './types'

const panel = z.enum(PANEL_KEYS)
const num = z.number().nullable()

export const styleOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('margins'), top: num, right: num, bottom: num, left: num }),
  z.object({ op: z.literal('panel_scale'), panel, scale: z.number() }),
  z.object({
    op: z.literal('block_font'),
    blockId: z.string(),
    size: num,
    weight: z.union([z.literal(400), z.literal(500), z.literal(700)]).nullable(),
    leading: num,
    after: num,
  }),
  z.object({ op: z.literal('block_font_reset'), blockId: z.string() }),
  z.object({
    op: z.literal('block_frame'),
    blockId: z.string(),
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
    align: z.enum(['top', 'bottom']),
  }),
  z.object({ op: z.literal('block_flow'), blockId: z.string() }),
  z.object({ op: z.literal('block_move'), blockId: z.string(), panel, index: z.number().int().nullable() }),
  z.object({ op: z.literal('block_box'), blockId: z.string(), boxed: z.boolean() }),
  z.object({
    op: z.literal('css_set'),
    target: z.string(),
    selector: z.string(),
    props: z
      .array(z.object({ property: z.string(), value: z.string().nullable() }))
      .min(1)
      .max(30),
  }),
  z.object({ op: z.literal('css_clear'), target: z.string(), selector: z.string().nullable() }),
  z.object({
    op: z.literal('image'),
    blockId: z.string(),
    align: z.enum(['left', 'center', 'right']).nullable(),
    fit: z.enum(['contain', 'cover']).nullable(),
  }),
])

export const styleOpsSchema = z.object({
  summary: z.string(),
  ops: z.array(styleOpSchema).min(1).max(40),
})

export type StyleOp = z.infer<typeof styleOpSchema>

type BlockLayout = {
  panel: PanelKey
  index: number
  frame?: Frame
  font?: Font
  boxed?: boolean
  align?: string
  fit?: string
}

export type StyleSnapshot = {
  margins: Margins | undefined
  css: CssRule[] | undefined
  scale: BulletinDoc['scale']
  blocks: Record<string, BlockLayout>
}

export type StyleResult = { doc: BulletinDoc; errors: string[]; undo: StyleSnapshot }

function between(value: number, min: number, max: number) {
  return Number.isFinite(value) && value >= min && value <= max
}

function name(block: Block) {
  return BLOCK_TYPE_LABELS[block.type]
}

function layoutOf(doc: BulletinDoc, id: string): BlockLayout | null {
  const found = findBlock(doc, id)
  if (!found) return null
  const b = found.block as Block & { boxed?: boolean; align?: string; fit?: string }
  return {
    panel: found.panel,
    index: found.index,
    frame: b.frame,
    font: b.font,
    boxed: b.boxed,
    align: b.align,
    fit: b.fit,
  }
}

function withCss(doc: BulletinDoc, css: CssRule[]): BulletinDoc {
  const { css: _old, ...rest } = doc
  return css.length ? { ...rest, css } : rest
}

function applyOne(doc: BulletinDoc, op: StyleOp): BulletinDoc | string {
  if (op.op === 'margins') {
    const current = marginsOf(doc)
    const next = {
      top: op.top ?? current.top,
      right: op.right ?? current.right,
      bottom: op.bottom ?? current.bottom,
      left: op.left ?? current.left,
    }
    if (!Object.values(next).every((v) => between(v, 3, 30))) return '여백은 3mm에서 30mm 사이여야 해요.'
    return setMargins(doc, next)
  }
  if (op.op === 'css_set' || op.op === 'css_clear') {
    if (op.target !== 'all' && !findBlock(doc, op.target)) return `블록 ${op.target}을 찾지 못했어요.`
    if (op.op === 'css_clear') return withCss(doc, clearCssRules(doc.css, op.target, op.selector))
    const css = setCssRule(doc.css, op.target, op.selector, op.props)
    const rule = css.find((r) => r.target === op.target && r.selector === op.selector.trim())
    const error = rule && cssRuleError(rule)
    if (error) return error
    return withCss(doc, css)
  }
  if (op.op === 'panel_scale') {
    if (!between(op.scale, 0.6, 1.2)) return '면 글자 배율은 0.6에서 1.2 사이여야 해요.'
    return setScale(doc, op.panel, op.scale)
  }
  const found = findBlock(doc, op.blockId)
  if (!found) return `블록 ${op.blockId}을 찾지 못했어요.`
  const block = found.block
  switch (op.op) {
    case 'block_font': {
      if (op.size !== null && !between(op.size, 6, 30)) return '글자 크기는 6pt에서 30pt 사이여야 해요.'
      if (op.leading !== null && !between(op.leading, 0.7, 2)) return '줄 간격 배율은 0.7에서 2 사이여야 해요.'
      if (op.after !== null && !between(op.after, -5, 20)) return '아래 간격은 -5mm에서 20mm 사이여야 해요.'
      const font: Font = {}
      if (op.size !== null) font.size = op.size
      if (op.weight !== null) font.weight = op.weight
      if (op.leading !== null) font.leading = op.leading
      if (op.after !== null) font.after = op.after
      return setFont(doc, block.id, font)
    }
    case 'block_font_reset': {
      const next = { ...block }
      delete next.font
      return updateBlock(doc, next)
    }
    case 'block_frame': {
      if (block.type === 'reserved') return '용지 인쇄 영역은 옮길 수 없어요.'
      if (!between(op.w, 10, 148.5) || !between(op.h, 5, 210)) return '틀 크기가 면을 벗어나요.'
      return setFrame(doc, block.id, clampFrame({ x: op.x, y: op.y, w: op.w, h: op.h, align: op.align }))
    }
    case 'block_flow':
      if (block.type === 'reserved') return '용지 인쇄 영역은 흐름에 넣을 수 없어요.'
      return setFrame(doc, block.id, undefined)
    case 'block_move': {
      if (block.type === 'reserved') return '용지 인쇄 영역은 옮길 수 없어요.'
      const without = removeBlock(doc, block.id)
      const list = without.panels[op.panel]
      const flows = list.filter((b) => !b.frame).length
      const index = op.index === null ? flows : Math.max(0, Math.min(op.index, list.length))
      return insertBlock(without, op.panel, index, block)
    }
    case 'block_box':
      if (block.type !== 'text') return `${name(block)}에는 테두리를 켤 수 없어요. 자유 텍스트만 돼요.`
      return updateBlock(doc, { ...block, boxed: op.boxed })
    case 'image':
      if (block.type !== 'image') return `${name(block)}은 이미지 블록이 아니에요.`
      return updateBlock(doc, { ...block, align: op.align ?? block.align, fit: op.fit ?? block.fit })
  }
}

function touched(op: StyleOp) {
  return 'blockId' in op ? op.blockId : null
}

export function applyStyleOps(doc: BulletinDoc, ops: StyleOp[]): StyleResult {
  const undo: StyleSnapshot = { margins: doc.margins, css: doc.css, scale: doc.scale, blocks: {} }
  const errors: string[] = []
  let next = doc
  for (const op of ops) {
    const id = touched(op)
    if (id && !undo.blocks[id]) {
      const layout = layoutOf(doc, id)
      if (layout) undo.blocks[id] = layout
    }
    const result = applyOne(next, op)
    if (typeof result === 'string') errors.push(result)
    else next = result
  }
  return { doc: next, errors, undo }
}

export function restoreStyle(doc: BulletinDoc, snapshot: StyleSnapshot): BulletinDoc {
  let next: BulletinDoc = { ...doc, margins: snapshot.margins, css: snapshot.css, scale: snapshot.scale }
  if (!snapshot.margins) delete next.margins
  if (!snapshot.css) delete next.css
  const entries = Object.entries(snapshot.blocks).sort(([, a], [, b]) => a.index - b.index)
  for (const [id, layout] of entries) {
    const found = findBlock(next, id)
    if (!found) continue
    const restored = { ...found.block, frame: layout.frame, font: layout.font } as Block & Record<string, unknown>
    if (!layout.frame) delete restored.frame
    if (!layout.font) delete restored.font
    if (layout.boxed !== undefined) restored.boxed = layout.boxed
    if (layout.align !== undefined) restored.align = layout.align
    if (layout.fit !== undefined) restored.fit = layout.fit
    const without = removeBlock(next, id)
    const index = Math.min(layout.index, without.panels[layout.panel].length)
    next = insertBlock(without, layout.panel, index, restored as Block)
  }
  return next
}

export type MeasuredLayout = {
  fill: Record<PanelKey, number>
  heights: Record<string, number>
}

const summaryBlockSchema = z.object({
  id: z.string(),
  type: z.enum(Object.keys(BLOCK_TYPE_LABELS) as [BlockType, ...BlockType[]]),
  name: z.string(),
  title: z.string().nullable(),
  placement: z.enum(['flow', 'fixed', 'paper']),
  frame: frameSchema.nullable(),
  font: fontSchema.nullable(),
  boxed: z.boolean().nullable(),
  image: z.object({ align: z.enum(['left', 'center', 'right']), fit: z.enum(['contain', 'cover']) }).nullable(),
  heightMm: z.number().nullable(),
})

export const layoutSummarySchema = z.object({
  paper: z.object({ width: z.number(), height: z.number(), unit: z.literal('mm'), margins: marginsSchema }),
  panels: z
    .array(
      z.object({
        panel,
        name: z.string(),
        scale: z.number(),
        fill: z.number().nullable(),
        blocks: z.array(summaryBlockSchema).max(60),
      }),
    )
    .length(PANEL_KEYS.length),
  css: z.array(cssRuleSchema).max(300).default([]),
})

export type LayoutSummary = z.infer<typeof layoutSummarySchema>

export function blockTitle(block: Block) {
  if (block.type === 'header' || block.type === 'news' || block.type === 'schedule') return block.title
  if (block.type === 'roster') return block.label
  return null
}

export function blockLabel(block: Block, panel: PanelKey) {
  return `${PANEL_LABELS[panel]} · ${blockTitle(block)?.trim() || BLOCK_TYPE_LABELS[block.type]}`
}

export function layoutSummary(doc: BulletinDoc, measured?: MeasuredLayout): LayoutSummary {
  return {
    paper: { width: PANEL_W, height: PANEL_H, unit: 'mm', margins: marginsOf(doc) },
    css: doc.css ?? [],
    panels: PANEL_KEYS.map((key) => ({
      panel: key,
      name: PANEL_LABELS[key],
      scale: doc.scale[key],
      fill: measured ? measured.fill[key] : null,
      blocks: doc.panels[key].map((block) => ({
        id: block.id,
        type: block.type,
        name: BLOCK_TYPE_LABELS[block.type],
        title: blockTitle(block),
        placement: block.frame ? 'fixed' : block.type === 'reserved' ? 'paper' : 'flow',
        frame: block.frame ?? null,
        font: block.font ?? null,
        boxed: block.type === 'text' ? block.boxed : null,
        image: block.type === 'image' ? { align: block.align, fit: block.fit } : null,
        heightMm: measured?.heights[block.id] ?? null,
      })),
    })),
  }
}

export function layoutDoc(summary: LayoutSummary): BulletinDoc {
  const panels = Object.fromEntries(
    summary.panels.map((p) => [
      p.panel,
      p.blocks.map((b) => ({
        id: b.id,
        type: b.type,
        ...(b.frame ? { frame: b.frame } : {}),
        ...(b.font ? { font: b.font } : {}),
        ...(b.boxed !== null ? { boxed: b.boxed } : {}),
        ...(b.image ?? {}),
      })),
    ]),
  ) as unknown as BulletinDoc['panels']
  return {
    version: DOC_VERSION,
    panels,
    margins: summary.paper.margins,
    ...(summary.css.length ? { css: summary.css } : {}),
    scale: Object.fromEntries(summary.panels.map((p) => [p.panel, p.scale])) as BulletinDoc['scale'],
  }
}
