import { Plus } from 'lucide-react'

import { newId } from '@/entities/bulletin/model/ids'
import type { OrderBlock, OrderRow } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

import { insertItem, moveItem, removeItem, replaceItem } from '../../model/list'
import { RowTools } from './fields'

export function OrderEditor({ block, onChange }: { block: OrderBlock; onChange: (b: OrderBlock) => void }) {
  const rows = block.rows

  function patch(index: number, value: Partial<OrderRow>) {
    onChange({ ...block, rows: replaceItem(rows, index, { ...rows[index], ...value }) })
  }

  function addAfter(index: number) {
    onChange({
      ...block,
      rows: insertItem(rows, index + 1, { id: newId(), stand: false, name: '', content: '', by: '' }),
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, i) => (
        <div key={row.id} className="flex flex-wrap items-center gap-1.5 border-b pb-2 md:flex-nowrap">
          <Button
            type="button"
            variant={row.stand ? 'default' : 'outline'}
            size="icon"
            className="size-11 shrink-0 text-base"
            aria-pressed={row.stand}
            aria-label="일어서서"
            title="일어서서 (기립)"
            onClick={() => patch(i, { stand: !row.stand })}
          >
            ↑
          </Button>
          <Input
            value={row.name}
            placeholder="순서"
            onChange={(e) => patch(i, { name: e.target.value })}
            className="h-11 w-28 text-base font-semibold"
            aria-label="순서 이름"
          />
          <Input
            value={row.content}
            placeholder="내용"
            onChange={(e) => patch(i, { content: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                addAfter(i)
              }
            }}
            className={cn('h-11 min-w-0 flex-1 basis-40 text-base')}
            aria-label="내용"
          />
          <Input
            value={row.by}
            placeholder="담당"
            onChange={(e) => patch(i, { by: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                addAfter(i)
              }
            }}
            className="h-11 w-28 text-base"
            aria-label="담당"
          />
          <RowTools
            canUp={i > 0}
            canDown={i < rows.length - 1}
            onUp={() => onChange({ ...block, rows: moveItem(rows, i, -1) })}
            onDown={() => onChange({ ...block, rows: moveItem(rows, i, 1) })}
            onRemove={() => onChange({ ...block, rows: removeItem(rows, i) })}
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="h-11 text-base" onClick={() => addAfter(rows.length - 1)}>
          <Plus /> 행 추가
        </Button>
        <span className="text-muted-foreground text-base">내용·담당 칸에서 엔터를 누르면 아래에 새 행이 생겨요.</span>
      </div>
    </div>
  )
}
