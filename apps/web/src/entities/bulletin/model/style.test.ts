import { describe, expect, it } from 'vitest'

import { createBlock, insertBlock } from './doc'
import { applyStyleOps, layoutDoc, layoutSummary, restoreStyle } from './style'
import { templateDoc } from './template'

const doc = templateDoc('2026-12-20')
const header = doc.panels.day[0]
const order = doc.panels.day[1]

describe('style ops', () => {
  it('changes only layout fields and keeps content', () => {
    const { doc: next, errors } = applyStyleOps(doc, [
      { op: 'block_font', blockId: order.id, size: 11, weight: null, leading: 0.9, after: 2 },
      { op: 'panel_scale', panel: 'day', scale: 0.9 },
      { op: 'margins', top: 10, right: null, bottom: null, left: null },
    ])
    expect(errors).toEqual([])
    expect(next.panels.day[1]).toEqual({ ...order, font: { size: 11, leading: 0.9, after: 2 } })
    expect(next.scale.day).toBe(0.9)
    expect(next.margins?.top).toBe(10)
  })

  it('rejects out of range values and unknown blocks without touching the doc', () => {
    const { doc: next, errors } = applyStyleOps(doc, [
      { op: 'panel_scale', panel: 'day', scale: 3 },
      { op: 'block_flow', blockId: 'nope' },
      { op: 'block_box', blockId: header.id, boxed: true },
    ])
    expect(errors).toHaveLength(3)
    expect(next).toBe(doc)
  })

  it('moves blocks between panels and restores them exactly', () => {
    const image = createBlock('image')
    const withImage = insertBlock(doc, 'pm', 0, image)
    const { doc: next, undo } = applyStyleOps(withImage, [
      { op: 'block_move', blockId: header.id, panel: 'pm', index: null },
      { op: 'block_frame', blockId: order.id, x: 10, y: 20, w: 100, h: 50, align: 'bottom' },
      { op: 'image', blockId: image.id, align: 'left', fit: 'cover' },
    ])
    expect(next.panels.day.some((b) => b.id === header.id)).toBe(false)
    expect(next.panels.day.find((b) => b.id === order.id)?.frame).toMatchObject({ x: 10, align: 'bottom' })
    expect(restoreStyle(next, undo)).toEqual(withImage)
  })

  it('validates against the layout summary sent to the server', () => {
    const base = layoutDoc(layoutSummary(doc))
    expect(applyStyleOps(base, [{ op: 'block_flow', blockId: order.id }]).errors).toEqual([])
    expect(applyStyleOps(base, [{ op: 'block_box', blockId: order.id, boxed: true }]).errors).toHaveLength(1)
  })
})
