import { describe, expect, it } from 'vitest'

import { toOrderBlock, toTextBlock } from './convert'
import { createBlock } from './doc'
import { columnPercents, imageStyle, paragraphStyle, safeImageSrc, textStyle } from './rich'
import { docSchema } from './schema'
import { templateDoc } from './template'

describe('rich text styles', () => {
  it('spreads distributed lines across the full width', () => {
    expect(paragraphStyle({ textAlign: 'distribute' })).toEqual({
      textAlign: 'justify',
      textAlignLast: 'justify',
      textJustify: 'inter-character',
    })
  })

  it('prefers hanging indent over first line indent', () => {
    expect(paragraphStyle({ hang: 2, indent: 1, inset: 1 })).toEqual({
      marginLeft: '1em',
      paddingLeft: '2em',
      textIndent: '-2em',
    })
  })

  it('ignores unsafe values', () => {
    expect(paragraphStyle({ textAlign: 'evil', indent: 999 })).toEqual({ textIndent: '20em' })
    expect(textStyle({ color: 'red;background:url(x)', fontSize: '12px' })).toEqual({})
    expect(safeImageSrc('javascript:alert(1)')).toBe('')
    expect(safeImageSrc('https://x.supabase.co/a.png')).toBe('https://x.supabase.co/a.png')
  })

  it('keeps image width between 10 and 100 percent', () => {
    expect(imageStyle({ width: 300, align: 'left' })).toMatchObject({
      width: '100%',
      marginLeft: 0,
      marginRight: 'auto',
    })
    expect(imageStyle({ width: 2 })).toMatchObject({ width: '10%' })
  })

  it('turns resized column widths into percents', () => {
    const cell = (w: number, span = 1) => ({
      type: 'tableCell',
      attrs: { colspan: span, colwidth: Array(span).fill(w) },
    })
    expect(
      columnPercents({ type: 'table', content: [{ type: 'tableRow', content: [cell(100), cell(50, 2)] }] }),
    ).toEqual([50, 25, 25])
    expect(columnPercents({ type: 'table', content: [{ type: 'tableRow', content: [cell(0)] }] })).toBeNull()
  })
})

describe('converting to a free block', () => {
  it('keeps every structured block valid after conversion', () => {
    const doc = templateDoc('2026-12-20')
    for (const type of ['header', 'order', 'news', 'schedule'] as const) {
      const block = doc.panels.day.find((b) => b.type === type) ?? createBlock(type)
      const text = toTextBlock({ ...block, frame: { x: 10, y: 10, w: 50, h: 20, align: 'top' } })
      expect(text?.type).toBe('text')
      expect(text?.frame).toMatchObject({ x: 10 })
      doc.panels.day.push(text!)
    }
    expect(() => docSchema.parse(doc)).not.toThrow()
  })

  it('leaves automatic blocks structured', () => {
    expect(toTextBlock(createBlock('roster'))).toBeNull()
    expect(toTextBlock(createBlock('scripture'))).toBeNull()
  })
})

describe('converting a free block to an order', () => {
  it('round-trips an order converted to free text', () => {
    const rows = [
      { id: 'a', stand: true, name: '찬송', content: '1장', by: '다같이' },
      { id: 'b', stand: false, name: '기도', content: '', by: '○○○' },
    ]
    const text = toTextBlock({ id: 'o', type: 'order', rows })
    if (!text) throw new Error('no text')
    expect(toOrderBlock(text).rows.map(({ id: _id, ...row }) => row)).toEqual(rows.map(({ id: _id, ...row }) => row))
  })

  it('turns each non-empty paragraph into a row', () => {
    const order = toOrderBlock({
      id: 't',
      type: 'text',
      boxed: false,
      content: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: ' 첫 줄 ' }] },
          { type: 'paragraph' },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: '둘째', marks: [{ type: 'bold' }] },
              { type: 'text', text: ' 줄' },
            ],
          },
        ],
      },
    })
    expect(order.rows.map((row) => row.content)).toEqual(['첫 줄', '둘째 줄'])
  })
})
