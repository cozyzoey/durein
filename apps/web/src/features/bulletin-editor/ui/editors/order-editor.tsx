import { newId } from '@/entities/bulletin/model/ids'
import type { OrderBlock, OrderRow } from '@/entities/bulletin/model/types'

import { type RowColumn, RowList } from './fields'

const COLUMNS: RowColumn<OrderRow>[] = [
  { key: 'stand', label: '기립', kind: 'toggle', track: '4rem', narrow: 'col-start-3 row-start-2' },
  { key: 'name', label: '순서', track: '8rem', narrow: 'col-start-1 row-start-1', strong: true },
  { key: 'content', label: '내용', track: 'minmax(0,1fr)', narrow: 'col-span-2 col-start-1 row-start-2' },
  { key: 'by', label: '담당', track: '7.5rem', narrow: 'col-start-2 row-start-1' },
]

export function OrderEditor({ block, onChange }: { block: OrderBlock; onChange: (b: OrderBlock) => void }) {
  return (
    <RowList
      rows={block.rows}
      onChange={(rows) => onChange({ ...block, rows })}
      columns={COLUMNS}
      narrowTracks="minmax(0,1fr) minmax(0,1fr) 5.5rem"
      make={() => ({ id: newId(), stand: false, name: '', content: '', by: '' })}
      addLabel="순서 추가"
    />
  )
}
