import { describe, expect, it } from 'vitest'

import { createBlock, duplicateBlock, findBlock, moveBlock, parseDoc, retargetDoc, shiftBlock } from './doc'
import { dayHymnNumbers, hymnNumber } from './hymns'
import { issueDisplay, issueFor } from './issue'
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
    expect(splitVerses(pasted)).toBe('8 그 지역에 목자들이 밤에\n9 주의 사자가 곁에 서고\n10 천사가 이르되 무서워하지 말라')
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

  it('falls back to an empty doc on invalid input', () => {
    expect(parseDoc({ nope: true }).panels.day).toEqual([])
    const valid = templateDoc('2026-12-20')
    expect(parseDoc(JSON.parse(JSON.stringify(valid)))).toEqual(valid)
  })

  it('creates every block type', () => {
    for (const type of ['cover', 'header', 'order', 'scripture', 'text', 'roster', 'news', 'schedule'] as const) {
      expect(createBlock(type).type).toBe(type)
    }
  })
})

describe('hymnNumber', () => {
  it('reads the number from printed hymn rows', () => {
    expect(hymnNumber('찬송가 198장 주 예수 해변서')).toBe(198)
    expect(hymnNumber('새찬송가 1 장')).toBe(1)
    expect(hymnNumber('645장')).toBe(645)
  })

  it('rejects rows without a valid hymn number', () => {
    expect(hymnNumber('왕이신 나의 하나님')).toBeNull()
    expect(hymnNumber('찬송가 0장')).toBeNull()
    expect(hymnNumber('찬송가 646장')).toBeNull()
  })
})

describe('dayHymnNumbers', () => {
  it('collects numbered hymn rows from the day service only', () => {
    const doc = templateDoc('2026-12-13')
    const rows = (panel: 'day' | 'pm') => doc.panels[panel].flatMap((b) => (b.type === 'order' ? b.rows : []))
    rows('day').filter((r) => r.name === '찬송').at(-1)!.content = '찬송가 198장 주 예수 해변서'
    rows('day').find((r) => r.name === '성경봉독')!.content = '마가복음 6장 35-44절'
    rows('pm').find((r) => r.name === '찬송')!.content = '찬송가 284장 오랫동안'
    expect(dayHymnNumbers(doc)).toEqual([198])
  })
})
