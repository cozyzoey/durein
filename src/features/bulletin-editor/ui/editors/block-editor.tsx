import type { Block } from '@/entities/bulletin/model/types'

import { ImageEditor } from './image-editor'
import { OrderEditor } from './order-editor'
import { RosterEditor } from './roster-editor'
import { ScriptureEditor } from './scripture-editor'
import { CoverEditor, HeaderEditor, NewsEditor, ReservedEditor, ScheduleEditor } from './simple-editors'
import { TextEditor } from './text-editor'

export function BlockEditor({
  block,
  onChange,
  rosterDate,
  imageFolder,
}: {
  block: Block
  onChange: (block: Block) => void
  rosterDate?: string
  imageFolder: string
}) {
  switch (block.type) {
    case 'cover':
      return <CoverEditor block={block} onChange={onChange} />
    case 'header':
      return <HeaderEditor block={block} onChange={onChange} />
    case 'order':
      return <OrderEditor block={block} onChange={onChange} />
    case 'scripture':
      return <ScriptureEditor block={block} onChange={onChange} />
    case 'text':
      return <TextEditor block={block} onChange={onChange} imageFolder={imageFolder} />
    case 'image':
      return <ImageEditor block={block} onChange={onChange} imageFolder={imageFolder} />
    case 'roster':
      return <RosterEditor block={block} onChange={onChange} rosterDate={rosterDate} />
    case 'news':
      return <NewsEditor block={block} onChange={onChange} />
    case 'schedule':
      return <ScheduleEditor block={block} onChange={onChange} />
    case 'reserved':
      return <ReservedEditor block={block} onChange={onChange} />
  }
}
