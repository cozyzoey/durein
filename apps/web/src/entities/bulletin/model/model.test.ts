import { describe, expect, it } from 'vitest'

import { createBlock, duplicateBlock, findBlock, moveBlock, parseDoc, retargetDoc, shiftBlock } from './doc'
import { issueDisplay, issueFor } from './issue'
import { DOC_VERSION, migrateDoc } from './migrate'
import { templateDoc } from './template'
import { parseVerseLines, splitVerses } from './verses'

describe('issueFor', () => {
  it('matches the printed bulletin numbering', () => {
    expect(issueFor('2026-12-13')).toBe('2026-50')
    expect(issueFor('2026-12-20')).toBe('2026-51')
    expect(issueFor('2026-01-04')).toBe('2026-01')
  })
})

describe('issueDisplay', () => {
  it('formats year-week labels', () => {
    expect(issueDisplay('2026-50')).toBe('제 50호')
    expect(issueDisplay('2026-05')).toBe('제 5호')
    expect(issueDisplay('제 1452호')).toBe('제 1452호')
  })
})

describe('splitVerses', () => {
  it('splits pasted text on consecutive verse numbers', () => {
    const pasted = '8 그 지역에 목자들이 밤에 9 주의 사자가 곁에 서고 10 천사가 이르되 무서워하지 말라'
    expect(splitVerses(pasted)).toBe(
      '8 그 지역에 목자들이 밤에\n9 주의 사자가 곁에 서고\n10 천사가 이르되 무서워하지 말라',
    )
  })

  it('ignores numbers that are not the next verse', () => {
    const pasted = '3 오천 명이 2 마리 물고기로 먹고 4 남은 것이 12 바구니'
    expect(splitVerses(pasted)).toBe('3 오천 명이 2 마리 물고기로 먹고\n4 남은 것이 12 바구니')
  })

  it('leaves text without a leading verse number alone', () => {
    expect(splitVerses('여호와는 나의 목자시니')).toBe('여호와는 나의 목자시니')
  })

  it('parses lines into number and text', () => {
    expect(parseVerseLines('1 태초에\n2 땅이')).toEqual([
      { no: '1', text: '태초에' },
      { no: '2', text: '땅이' },
    ])
  })
})

describe('doc operations', () => {
  it('moves a block to another panel at a position', () => {
    const doc = templateDoc('2026-12-20')
    const roster = doc.panels.pm.find((b) => b.type === 'roster')!
    const moved = moveBlock(doc, roster.id, { panel: 'day', index: 1 })
    expect(moved.panels.pm.some((b) => b.id === roster.id)).toBe(false)
    expect(moved.panels.day[1].id).toBe(roster.id)
    expect(doc.panels.pm.some((b) => b.id === roster.id)).toBe(true)
  })

  it('shifts within a panel and stops at the edges', () => {
    const doc = templateDoc('2026-12-20')
    const first = doc.panels.day[0]
    expect(shiftBlock(doc, first.id, -1)).toBe(doc)
    expect(shiftBlock(doc, first.id, 1).panels.day[1].id).toBe(first.id)
  })

  it('duplicates with fresh ids', () => {
    const doc = templateDoc('2026-12-20')
    const order = doc.panels.day[1]
    const dup = duplicateBlock(doc, order.id)
    const copy = dup.panels.day[2]
    expect(copy.type).toBe('order')
    expect(copy.id).not.toBe(order.id)
    if (copy.type === 'order' && order.type === 'order') {
      expect(copy.rows[0].id).not.toBe(order.rows[0].id)
      expect(copy.rows.map((r) => r.name)).toEqual(order.rows.map((r) => r.name))
    }
  })

  it('retargets the cover to a new date', () => {
    const doc = retargetDoc(templateDoc('2026-12-13'), '2026-12-20')
    const cover = findBlock(doc, doc.panels.cover[0].id)!.block
    expect(cover.type === 'cover' && cover.issueLabel).toBe('2026-51')
    expect(cover.type === 'cover' && cover.dateLabel).toBe('12월 20일')
  })

  it('refuses invalid input instead of returning an empty doc', () => {
    expect(() => parseDoc({ nope: true })).toThrow()
    expect(() => parseDoc({ ...templateDoc('2026-12-20'), version: DOC_VERSION + 1 })).toThrow()
    const valid = templateDoc('2026-12-20')
    expect(parseDoc(JSON.parse(JSON.stringify(valid)))).toEqual(valid)
  })

  it('keeps current docs unchanged when migrating', () => {
    const doc = templateDoc('2026-12-20')
    expect(migrateDoc(doc)).toEqual(doc)
  })

  it('creates every block type', () => {
    for (const type of [
      'cover',
      'header',
      'order',
      'scripture',
      'text',
      'roster',
      'news',
      'schedule',
      'reserved',
    ] as const) {
      expect(createBlock(type).type).toBe(type)
    }
  })
})
