import { describe, expect, it } from 'vitest'

import { clampFrame, moveRect, PAPER_MARGINS, pinToBottom, resizeRect, setFont, setFrame, snapTargets } from './layout'
import { applyTemplate, templateDoc } from './template'

const targets = snapTargets(PAPER_MARGINS, [])

describe('frame geometry', () => {
  it('snaps a moved edge to the paper margin', () => {
    const { rect, guides } = moveRect({ x: 20, y: 50, w: 40, h: 20 }, -8.8, 0, targets)
    expect(rect.x).toBe(10.6)
    expect(guides.x).toEqual([10.6])
  })

  it('moves freely when snapping is off', () => {
    expect(moveRect({ x: 20, y: 50, w: 40, h: 20 }, -8.8, 0, targets, 0).rect.x).toBeCloseTo(11.2)
  })

  it('resizes from a corner without going below the minimum', () => {
    const { rect } = resizeRect({ x: 20, y: 20, w: 40, h: 20 }, 'nw', 100, 100, targets, 0)
    expect(rect.w).toBe(4)
    expect(rect.h).toBe(4)
    expect(rect.x + rect.w).toBe(60)
  })

  it('keeps frames inside the panel', () => {
    expect(clampFrame({ x: 140, y: -5, w: 30, h: 10, align: 'top' })).toMatchObject({ x: 118.5, y: 0 })
  })

  it('pins a frame to the bottom margin', () => {
    expect(pinToBottom({ x: 10, y: 0, w: 50, h: 60, align: 'top' }, PAPER_MARGINS)).toMatchObject({
      y: 140,
      align: 'bottom',
    })
  })

  it('sets and clears frames and fonts', () => {
    const doc = templateDoc('2026-12-20')
    const id = doc.panels.day[0].id
    const framed = setFrame(doc, id, { x: 10, y: 10, w: 50, h: 20, align: 'top' })
    expect(framed.panels.day[0].frame).toMatchObject({ w: 50 })
    expect('frame' in setFrame(framed, id, undefined).panels.day[0]).toBe(false)
    const bold = setFont(doc, id, { weight: 700 })
    expect(bold.panels.day[0].font).toEqual({ weight: 700 })
    expect('font' in setFont(bold, id, { weight: undefined }).panels.day[0]).toBe(false)
  })
})

describe('applyTemplate', () => {
  it('keeps the template layout and the source content', () => {
    const template = templateDoc('2026-12-13')
    const roster = template.panels.pm.find((b) => b.type === 'roster')!
    const moved = setFrame(template, roster.id, { x: 10, y: 20, w: 100, h: 40, align: 'top' })
    const content = templateDoc('2026-12-13')
    const order = content.panels.day.find((b) => b.type === 'order')!
    if (order.type === 'order') order.rows[1].content = '이번 주 본문'
    const result = applyTemplate(moved, content, '2026-12-20')
    const resultOrder = result.panels.day.find((b) => b.type === 'order')!
    expect(resultOrder.type === 'order' && resultOrder.rows[1].content).toBe('이번 주 본문')
    expect(result.panels.pm.find((b) => b.type === 'roster')!.frame).toMatchObject({ y: 20, h: 40 })
    const cover = result.panels.cover.find((b) => b.type === 'cover')!
    expect(cover.type === 'cover' && cover.issueLabel).toBe('2026-51')
  })

  it('prefers the same block id over the first block of a type', () => {
    const template = templateDoc('2026-12-13')
    const [, second] = template.panels.notice
    const content = structuredClone(template)
    const roster = content.panels.notice[1]
    if (roster.type === 'roster') roster.label = '바뀐 이름'
    const result = applyTemplate(template, content, '2026-12-20')
    const same = result.panels.notice.find((b) => b.id === second.id)!
    expect(same.type === 'roster' && same.label).toBe('바뀐 이름')
  })

  it('keeps this week flow blocks and takes their style from the template', () => {
    const template = templateDoc('2026-12-13')
    const header = template.panels.day[0]
    const styled = setFont(template, header.id, { size: 12 })
    const content = templateDoc('2026-12-13')
    content.panels.day.push({ id: 'extra', type: 'text', boxed: false, content: { type: 'doc' } })
    const result = applyTemplate(styled, content, '2026-12-20')
    expect(result.panels.day.map((b) => b.id)).toContain('extra')
    expect(result.panels.day.find((b) => b.type === 'header')!.font).toEqual({ size: 12 })
    expect(result.panels.day.filter((b) => b.type === 'header')).toHaveLength(1)
  })

  it('starts from the template when there is no previous bulletin', () => {
    const template = templateDoc('2026-12-13')
    expect(applyTemplate(template, null, '2026-12-20').panels.pm.length).toBe(template.panels.pm.length)
  })
})
