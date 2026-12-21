import type { Editor } from '@tiptap/react'

import { type Align, FONT_STEPS, type TableBox, type TableLines } from '@/entities/bulletin/model/rich'

const TEXT_NODES = ['paragraph', 'heading'] as const

function updateText(editor: Editor, attrs: Record<string, unknown>) {
  let chain = editor.chain().focus()
  for (const type of TEXT_NODES) chain = chain.updateAttributes(type, attrs)
  return chain.run()
}

function current(editor: Editor, key: string) {
  const paragraph = editor.getAttributes('paragraph')[key]
  return paragraph ?? editor.getAttributes('heading')[key] ?? null
}

export function setAlign(editor: Editor, align: Align) {
  return updateText(editor, { textAlign: align === 'left' ? null : align })
}

export function activeAlign(editor: Editor): Align {
  return (current(editor, 'textAlign') as Align | null) ?? 'left'
}

export function toggleIndent(editor: Editor) {
  return updateText(editor, { indent: current(editor, 'indent') ? null : 1, hang: null })
}

export function toggleHang(editor: Editor) {
  return updateText(editor, { hang: current(editor, 'hang') ? null : 1, indent: null })
}

export function shiftInset(editor: Editor, delta: 1 | -1) {
  if (editor.isActive('listItem')) {
    return delta > 0
      ? editor.chain().focus().sinkListItem('listItem').run()
      : editor.chain().focus().liftListItem('listItem').run()
  }
  const next = Math.max(0, (Number(current(editor, 'inset')) || 0) + delta)
  return updateText(editor, { inset: next || null })
}

export function fontStep(editor: Editor) {
  const size = editor.getAttributes('textStyle').fontSize as string | undefined
  const index = FONT_STEPS.indexOf((size ?? '1em') as (typeof FONT_STEPS)[number])
  return index < 0 ? FONT_STEPS.indexOf('1em') : index
}

export function stepFont(editor: Editor, delta: 1 | -1) {
  const next = FONT_STEPS[Math.max(0, Math.min(FONT_STEPS.length - 1, fontStep(editor) + delta))]
  return next === '1em'
    ? editor.chain().focus().unsetFontSize().run()
    : editor.chain().focus().setFontSize(next).run()
}

export function setTableStyle(editor: Editor, attrs: { lines?: TableLines; box?: TableBox }) {
  return editor.chain().focus().updateAttributes('table', attrs).run()
}

export function insertTable(editor: Editor, rows = 3, cols = 3) {
  return editor.chain().focus().insertTable({ rows, cols, withHeaderRow: false }).run()
}

export function insertImage(editor: Editor, src: string) {
  return editor.chain().focus().setImage({ src }).run()
}
