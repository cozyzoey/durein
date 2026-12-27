import { type Editor, Extension, Mark } from '@tiptap/react'
import Image from '@tiptap/extension-image'
import { Table, TableCell, TableHeader, TableRow, TableView } from '@tiptap/extension-table'
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style'
import { Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'

import type { RichNode } from '@/entities/bulletin/model/types'
import {
  columnPercents,
  cssText,
  imageStyle,
  isAlign,
  paragraphStyle,
  tableBox,
  tableLines,
} from '@/entities/bulletin/model/rich'
import type { JsonValue } from '@/shared/lib/json'

function emFrom(value: string) {
  const match = value.match(/^(-?\d+(?:\.\d+)?)em$/)
  return match ? Math.abs(Number(match[1])) : null
}

function shiftParagraph(editor: Editor, delta: 1 | -1) {
  if (editor.isActive('table') || editor.isActive('listItem')) return false
  const type = editor.isActive('heading') ? 'heading' : 'paragraph'
  const next = Math.max(0, (Number(editor.getAttributes(type).inset) || 0) + delta)
  editor.commands.updateAttributes(type, { inset: next || null })
  return true
}

const ParagraphFormat = Extension.create({
  name: 'paragraphFormat',
  addKeyboardShortcuts() {
    return {
      Tab: () => shiftParagraph(this.editor, 1),
      'Shift-Tab': () => shiftParagraph(this.editor, -1),
    }
  },
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          textAlign: {
            default: null,
            parseHTML: (el) => {
              if (el.style.textAlignLast === 'justify') return 'distribute'
              const value = el.style.textAlign
              return isAlign(value) && value !== 'left' ? value : null
            },
            renderHTML: () => ({}),
          },
          indent: {
            default: null,
            parseHTML: (el) => (el.style.paddingLeft ? null : emFrom(el.style.textIndent)),
            renderHTML: () => ({}),
          },
          hang: {
            default: null,
            parseHTML: (el) => (el.style.paddingLeft ? emFrom(el.style.paddingLeft) : null),
            renderHTML: () => ({}),
          },
          inset: {
            default: null,
            parseHTML: (el) => emFrom(el.style.marginLeft),
            renderHTML: (attrs) => {
              const style = cssText(paragraphStyle(attrs as Record<string, JsonValue>))
              return style ? { style } : {}
            },
          },
        },
      },
    ]
  },
})

const Label = Mark.create({
  name: 'label',
  parseHTML: () => [{ tag: 'span[data-label]' }],
  renderHTML: () => ['span', { 'data-label': '' }, 0],
})

class PercentTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) {
    super(...args)
    this.usePercents()
  }

  update(node: ConstructorParameters<typeof TableView>[0]) {
    if (!super.update(node)) return false
    this.usePercents()
    return true
  }

  private usePercents() {
    const percents = columnPercents(this.node.toJSON() as RichNode)
    if (!percents) return
    this.table.style.width = ''
    this.table.style.minWidth = ''
    Array.from(this.colgroup.children).forEach((col, i) => {
      const style = (col as HTMLElement).style
      style.width = `${percents[i]}%`
      style.minWidth = ''
    })
  }
}

const PrintTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      lines: {
        default: 'grid',
        parseHTML: (el) => el.getAttribute('data-lines') ?? 'grid',
        renderHTML: (attrs) => ({ 'data-lines': tableLines(attrs as Record<string, JsonValue>) }),
      },
      box: {
        default: 'none',
        parseHTML: (el) => el.getAttribute('data-box') ?? 'none',
        renderHTML: (attrs) => ({ 'data-box': tableBox(attrs as Record<string, JsonValue>) }),
      },
    }
  },
})

const PrintImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: 100, parseHTML: (el) => parseFloat(el.style.width) || 100, renderHTML: () => ({}) },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') ?? 'center',
        renderHTML: (attrs) => ({
          'data-align': attrs.align,
          style: cssText(imageStyle(attrs as Record<string, JsonValue>)),
        }),
      },
    }
  },
})

export function richExtensions(placeholder: string) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      code: false,
      codeBlock: false,
      blockquote: false,
      link: false,
      trailingNode: false,
    }),
    ParagraphFormat,
    TextStyle,
    Label,
    Color,
    FontSize,
    PrintTable.configure({ resizable: true, cellMinWidth: 16, lastColumnResizable: false, View: PercentTableView }),
    TableRow,
    TableHeader,
    TableCell,
    PrintImage.configure({ inline: false, allowBase64: false }),
    Placeholder.configure({ placeholder, showOnlyCurrent: true, includeChildren: true }),
  ]
}
