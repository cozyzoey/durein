import { useState } from 'react'

import { parseVerseLines } from '@/entities/bulletin/model/verses'
import type { Block, RichNode } from '@/entities/bulletin/model/types'
import { BlockView, type BlockEdit, type FieldPath, sheetClasses as s } from '@/widgets/bulletin-sheet'

import { getIn, insertRow, removeRow, rowIsEmpty, setIn } from '../model/block-edit'
import { focusField, InlineField } from './inline-field'
import { RichBlock, type SlashRequest } from './rich-block'

export type BlockUpdate = (updater: (block: Block) => Block) => void

function fieldKey(blockId: string, path: FieldPath) {
  return `${blockId}:${path.join('.')}`
}

function VersesField({ blockId, value, path, onChange }: {
  blockId: string
  value: string
  path: FieldPath
  onChange: (value: string) => void
}) {
  const [editing, setEditing] = useState(false)
  if (editing)
    return (
      <div className={s.verses}>
        <InlineField
          fieldKey={fieldKey(blockId, path)}
          value={value}
          onChange={onChange}
          multiline
          autoFocus
          placeholder="본문을 붙여넣으세요. 절 번호로 나눠요"
          onBlur={() => setEditing(false)}
        />
      </div>
    )
  const verses = parseVerseLines(value)
  return (
    <div
      className={s.verses}
      role="textbox"
      tabIndex={0}
      aria-label="성경 본문"
      onFocus={() => setEditing(true)}
      onMouseDown={(event) => {
        event.preventDefault()
        setEditing(true)
      }}
    >
      {verses.map((verse, i) => (
        <div key={i} className={s.verse}>
          <span className={s.verseNo}>{verse.no}</span>
          <span>{verse.text}</span>
        </div>
      ))}
      {!value.trim() && <span className={s.empty}>본문을 붙여넣으세요</span>}
    </div>
  )
}

export function EditableBlock({
  block,
  update,
  onSlash,
  imageFolder,
}: {
  block: Block
  update: BlockUpdate
  onSlash: (request: SlashRequest) => void
  imageFolder: string
}) {
  const edit: BlockEdit = {
    field: (value, path, options) => {
      const row = options?.row
      const column = path.at(-1)
      const rowId = row ? getIn(block, [row.list, row.index, 'id']) : null
      return (
        <InlineField
          key={rowId ? `${rowId}.${column}` : path.join('.')}
          fieldKey={fieldKey(block.id, path)}
          value={value}
          multiline={options?.multiline}
          placeholder={options?.placeholder}
          onChange={(next) => update((b) => setIn(b, path, next))}
          onEnter={
            row
              ? () => {
                  update((b) => insertRow(b, row.list, row.index + 1))
                  focusField(fieldKey(block.id, [row.list, row.index + 1, column!]), 'start')
                }
              : undefined
          }
          onRemove={
            row && row.index > 0
              ? () => {
                  if (!rowIsEmpty(block, row.list, row.index)) return
                  update((b) => removeRow(b, row.list, row.index))
                  focusField(fieldKey(block.id, [row.list, row.index - 1, column!]))
                }
              : undefined
          }
        />
      )
    },
    toggle: (path) => update((b) => setIn(b, path, !getIn(b, path))),
    verses: (value, path) => (
      <VersesField
        blockId={block.id}
        value={value}
        path={path}
        onChange={(next) => update((b) => setIn(b, path, next))}
      />
    ),
    rich: () =>
      block.type === 'text' ? (
        <RichBlock
          content={block.content}
          onChange={(content: RichNode) => update((b) => (b.type === 'text' ? { ...b, content } : b))}
          onSlash={onSlash}
          imageFolder={imageFolder}
        />
      ) : null,
  }
  return <BlockView block={block} edit={edit} />
}
