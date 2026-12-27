import type { JsonValue } from '@/shared/lib/json'

import { newId } from './ids'
import type { Block, RichNode, TextBlock } from './types'

type Cell = { text: string; marks?: RichNode['marks']; attrs?: Record<string, JsonValue> }

function run(text: string, marks?: RichNode['marks']): RichNode[] {
  return text ? [{ type: 'text', text, ...(marks?.length ? { marks } : {}) }] : []
}

function paragraph(text: string, attrs?: Record<string, JsonValue>, marks?: RichNode['marks']): RichNode {
  const content = run(text, marks)
  return { type: 'paragraph', ...(attrs ? { attrs } : {}), ...(content.length ? { content } : {}) }
}

function lines(text: string, attrs?: Record<string, JsonValue>, marks?: RichNode['marks']) {
  return text.split('\n').map((line) => paragraph(line, attrs, marks))
}

function table(rows: Cell[][], widths: number[], attrs: Record<string, JsonValue>): RichNode {
  return {
    type: 'table',
    attrs,
    content: rows.map((row) => ({
      type: 'tableRow',
      content: row.map((cell, i) => ({
        type: 'tableCell',
        attrs: { colspan: 1, rowspan: 1, colwidth: [widths[i]] },
        content: lines(cell.text, cell.attrs, cell.marks),
      })),
    })),
  }
}

const BOLD = [{ type: 'bold' }]
const MUTED = [{ type: 'textStyle', attrs: { color: '#6b6b6b' } }]
const label = (text: string): RichNode => paragraph(text, undefined, [{ type: 'label' }])

function contentOf(block: Block): RichNode[] | null {
  switch (block.type) {
    case 'header':
      return [
        table(
          [
            [
              { text: block.title, marks: [...BOLD, { type: 'textStyle', attrs: { fontSize: '1.5em' } }] },
              { text: block.time, attrs: { textAlign: 'right' } },
            ],
          ],
          [300, 200],
          { lines: 'none', box: 'none' },
        ),
        ...(block.lines.trim() ? lines(block.lines, undefined, MUTED) : []),
        { type: 'horizontalRule' },
      ]
    case 'order':
      return [
        table(
          block.rows.map((row) => [
            { text: row.stand ? '↑' : '', attrs: { textAlign: 'center' }, marks: BOLD },
            { text: row.name, attrs: { textAlign: 'distribute' }, marks: BOLD },
            { text: row.content, attrs: { textAlign: 'center' } },
            { text: row.by, attrs: { textAlign: 'distribute' } },
          ]),
          [25, 100, 270, 105],
          { lines: 'dotted', box: 'none' },
        ),
      ]
    case 'news':
      return [
        ...(block.title
          ? [paragraph(block.title, undefined, [...BOLD, { type: 'textStyle', attrs: { fontSize: '1.15em' } }])]
          : []),
        {
          type: 'orderedList',
          attrs: { start: 1 },
          content: block.items
            .filter((item) => item.text.trim())
            .map((item) => {
              const [head, ...rest] = item.text.split('\n')
              return {
                type: 'listItem',
                content: [paragraph(head), ...rest.filter(Boolean).map((line) => paragraph(line, undefined, MUTED))],
              }
            }),
        },
      ]
    case 'schedule':
      return [
        ...(block.title ? [label(block.title)] : []),
        table(
          block.rows.map((row) => [
            { text: row.name, attrs: { textAlign: 'distribute' } },
            { text: [row.time, row.place].filter(Boolean).join(' ') },
          ]),
          [200, 200],
          { lines: 'none', box: 'round' },
        ),
      ]
    default:
      return null
  }
}

export function canConvertToText(block: Block) {
  return block.type === 'header' || block.type === 'order' || block.type === 'news' || block.type === 'schedule'
}

export function toTextBlock(block: Block): TextBlock | null {
  const content = contentOf(block)
  if (!content) return null
  return {
    id: newId(),
    type: 'text',
    ...(block.frame ? { frame: block.frame } : {}),
    ...(block.font ? { font: block.font } : {}),
    boxed: false,
    content: { type: 'doc', content },
  }
}
