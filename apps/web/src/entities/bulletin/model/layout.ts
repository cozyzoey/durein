import { findBlock, updateBlock } from './doc'
import type { Block, BulletinDoc, Font, Frame, Margins } from './types'

export const PANEL_W = 148.5
export const PANEL_H = 210
export const PAPER_MARGINS: Margins = { top: 8, right: 9.4, bottom: 10, left: 10.6 }
export const MIN_FRAME = 4
export const SNAP_MM = 1.5

const NOTICE_FONT_BLOCKS: Block['type'][] = ['news', 'schedule', 'text']

export function defaultFontPt(block: Block) {
  const notice = NOTICE_FONT_BLOCKS.includes(block.type) || (block.type === 'roster' && block.boardId === 'volunteer')
  return notice ? 10 : 9
}

export type Rect = { x: number; y: number; w: number; h: number }

export function marginsOf(doc: BulletinDoc): Margins {
  return doc.margins ?? PAPER_MARGINS
}

export function contentBox(margins: Margins): Rect {
  return {
    x: margins.left,
    y: margins.top,
    w: PANEL_W - margins.left - margins.right,
    h: PANEL_H - margins.top - margins.bottom,
  }
}
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
export type Guides = { x: number[]; y: number[] }

const round = (value: number) => Math.round(value * 10) / 10

export function frameOf(rect: Rect, align: Frame['align'] = 'top'): Frame {
  return { x: round(rect.x), y: round(rect.y), w: round(rect.w), h: round(rect.h), align }
}

export function clampFrame(frame: Frame): Frame {
  const w = Math.min(PANEL_W, Math.max(MIN_FRAME, frame.w))
  const h = Math.min(PANEL_H, Math.max(MIN_FRAME, frame.h))
  return {
    ...frame,
    w: round(w),
    h: round(h),
    x: round(Math.min(PANEL_W - w, Math.max(0, frame.x))),
    y: round(Math.min(PANEL_H - h, Math.max(0, frame.y))),
  }
}

export function snapTargets(margins: Margins, others: Rect[]): Guides {
  const box = contentBox(margins)
  const x = [0, PANEL_W / 2, PANEL_W, box.x, box.x + box.w]
  const y = [0, PANEL_H / 2, PANEL_H, box.y, box.y + box.h]
  for (const r of others) {
    x.push(r.x, r.x + r.w / 2, r.x + r.w)
    y.push(r.y, r.y + r.h / 2, r.y + r.h)
  }
  return { x, y }
}

function nearest(points: number[], targets: number[], threshold: number) {
  let best: { delta: number; at: number } | null = null
  for (const p of points) {
    for (const t of targets) {
      const delta = t - p
      if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at: t }
    }
  }
  return best
}

export function moveRect(start: Rect, dx: number, dy: number, targets: Guides, threshold = SNAP_MM) {
  const rect = { ...start, x: start.x + dx, y: start.y + dy }
  const sx = nearest([rect.x, rect.x + rect.w / 2, rect.x + rect.w], targets.x, threshold)
  const sy = nearest([rect.y, rect.y + rect.h / 2, rect.y + rect.h], targets.y, threshold)
  if (sx) rect.x += sx.delta
  if (sy) rect.y += sy.delta
  return { rect, guides: { x: sx ? [sx.at] : [], y: sy ? [sy.at] : [] } }
}

export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, targets: Guides, threshold = SNAP_MM) {
  let left = start.x
  let top = start.y
  let right = start.x + start.w
  let bottom = start.y + start.h
  const guides: Guides = { x: [], y: [] }
  function snap(value: number, axis: 'x' | 'y') {
    const hit = nearest([value], targets[axis], threshold)
    if (!hit) return value
    guides[axis].push(hit.at)
    return hit.at
  }
  if (handle.includes('w')) left = Math.min(snap(left + dx, 'x'), right - MIN_FRAME)
  if (handle.includes('e')) right = Math.max(snap(right + dx, 'x'), left + MIN_FRAME)
  if (handle.includes('n')) top = Math.min(snap(top + dy, 'y'), bottom - MIN_FRAME)
  if (handle.includes('s')) bottom = Math.max(snap(bottom + dy, 'y'), top + MIN_FRAME)
  return { rect: { x: left, y: top, w: right - left, h: bottom - top }, guides }
}

export function overlaps(a: Rect, b: Rect) {
  const gap = 0.3
  return a.x + gap < b.x + b.w && b.x + gap < a.x + a.w && a.y + gap < b.y + b.h && b.y + gap < a.y + a.h
}

export function setFrame(doc: BulletinDoc, blockId: string, frame: Frame | undefined): BulletinDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const next = { ...found.block, frame: frame && clampFrame(frame) }
  if (!frame) delete next.frame
  return updateBlock(doc, next)
}

export function pinToBottom(frame: Frame, margins: Margins): Frame {
  const box = contentBox(margins)
  return { ...frame, y: round(box.y + box.h - frame.h), align: 'bottom' }
}

export function fitContentWidth(frame: Frame, margins: Margins): Frame {
  const box = contentBox(margins)
  return { ...frame, x: box.x, w: round(box.w) }
}

export function setMargins(doc: BulletinDoc, margins: Margins): BulletinDoc {
  const clamp = (v: number) => round(Math.min(60, Math.max(0, v)))
  return {
    ...doc,
    margins: {
      top: clamp(margins.top),
      right: clamp(margins.right),
      bottom: clamp(margins.bottom),
      left: clamp(margins.left),
    },
  }
}

export function setFont(doc: BulletinDoc, blockId: string, font: Font): BulletinDoc {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const merged = Object.fromEntries(
    Object.entries({ ...found.block.font, ...font }).filter(([, value]) => value !== undefined),
  ) as Font
  const next = { ...found.block, font: Object.keys(merged).length ? merged : undefined }
  if (!next.font) delete next.font
  return updateBlock(doc, next)
}
