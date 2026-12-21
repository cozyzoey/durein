import { describe, expect, it } from 'vitest'

import { createBlock } from '@/entities/bulletin/model/doc'
import { templateDoc } from '@/entities/bulletin/model/template'
import type { OrderBlock } from '@/entities/bulletin/model/types'

import { insertRow, removeRow, rowIsEmpty, setIn } from './block-edit'
import { flowDrop, moveTo } from './flow-drop'

describe('inline row editing', () => {
  it('updates nested values without touching the original', () => {
    const block = createBlock('order') as OrderBlock
    const next = setIn(block, ['rows', 0, 'name'], '찬송')
    expect(next.rows[0].name).toBe('찬송')
    expect(block.rows[0].name).not.toBe('찬송')
  })

  it('adds an empty row after the current one and keeps at least one', () => {
    const block = createBlock('order') as OrderBlock
    const added = insertRow(block, 'rows', 1) as OrderBlock
    expect(added.rows).toHaveLength(block.rows.length + 1)
    expect(rowIsEmpty(added, 'rows', 1)).toBe(true)
    let single = added
    while ((single as OrderBlock).rows.length > 1) single = removeRow(single, 'rows', 0) as OrderBlock
    expect(removeRow(single, 'rows', 0)).toBe(single)
  })
})

describe('moving flow blocks', () => {
  const doc = templateDoc('2026-12-20')
  const [a, b] = doc.panels.day
  const rects = { [a.id]: { x: 10, y: 10, w: 100, h: 20 }, [b.id]: { x: 10, y: 32, w: 100, h: 20 } }

  it('drops above the block under the upper half', () => {
    expect(flowDrop(doc.panels.day, rects, 35, 'other')).toEqual({ index: 1, lineY: 31 })
  })

  it('moves a block down within the same panel', () => {
    const moved = moveTo(doc, a.id, 'day', 2)
    expect(moved.panels.day[1].id).toBe(a.id)
  })

  it('moves a block to another panel', () => {
    const moved = moveTo(doc, a.id, 'notice', 0)
    expect(moved.panels.notice[0].id).toBe(a.id)
    expect(moved.panels.day.some((x) => x.id === a.id)).toBe(false)
  })
})
