import { Download, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { newId } from '@/entities/bulletin/model/ids'
import type { RosterBlock, RosterRow } from '@/entities/bulletin/model/types'
import { BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import { loadRosterRows } from '../../api/load-roster'
import { moveItem, removeItem, replaceItem } from '../../model/list'
import { RowTools, TextField } from './fields'

const COLUMNS: { key: keyof Omit<RosterRow, 'id'>; label: string; width: string }[] = [
  { key: 'role', label: '역할', width: 'flex-1 basis-40' },
  { key: 'd1', label: '날짜1', width: 'w-20' },
  { key: 'p1', label: '담당1', width: 'flex-1 basis-28' },
  { key: 'd2', label: '날짜2', width: 'w-20' },
  { key: 'p2', label: '담당2', width: 'flex-1 basis-28' },
]

export function RosterEditor({
  block,
  onChange,
  rosterDate,
}: {
  block: RosterBlock
  onChange: (b: RosterBlock) => void
  rosterDate?: string
}) {
  const [loading, setLoading] = useState(false)
  const rows = block.rows
  const boardId = block.boardId ?? 'serving'

  async function handleLoad() {
    if (!rosterDate) return
    setLoading(true)
    try {
      const loaded = await loadRosterRows(boardId, rosterDate)
      onChange({ ...block, rows: loaded.map((row) => ({ id: newId(), ...row })) })
      toast.success(`${BOARD_LABELS[boardId]}에서 ${loaded.length}행을 불러왔어요.`)
    } catch {
      toast.error('불러오지 못했어요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <TextField
          className="flex-1"
          label="표 제목"
          value={block.label}
          onChange={(v) => onChange({ ...block, label: v })}
        />
        <Select value={boardId} onValueChange={(v) => onChange({ ...block, boardId: v as BoardId })}>
          <SelectTrigger className="h-11 w-32 text-base" aria-label="불러올 표">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="serving" className="text-base">
              섬김표
            </SelectItem>
            <SelectItem value="volunteer" className="text-base">
              봉사표
            </SelectItem>
          </SelectContent>
        </Select>
        {rosterDate && (
          <Button type="button" variant="outline" className="h-11 text-base" onClick={handleLoad} pending={loading}>
            <Download /> {loading ? '불러오는 중' : '표에서 불러오기'}
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-base">
        불러온 뒤에도 칸을 직접 고칠 수 있어요. 발행하면 이 내용 그대로 남아요.
      </p>
      {rows.map((row, i) => (
        <div key={row.id} className="flex flex-wrap items-center gap-1.5 border-b pb-2 lg:flex-nowrap">
          {COLUMNS.map((col) => (
            <Input
              key={col.key}
              value={row[col.key]}
              placeholder={col.label}
              aria-label={col.label}
              onChange={(e) =>
                onChange({ ...block, rows: replaceItem(rows, i, { ...row, [col.key]: e.target.value }) })
              }
              className={`h-11 min-w-0 text-base ${col.width}`}
            />
          ))}
          <RowTools
            canUp={i > 0}
            canDown={i < rows.length - 1}
            onUp={() => onChange({ ...block, rows: moveItem(rows, i, -1) })}
            onDown={() => onChange({ ...block, rows: moveItem(rows, i, 1) })}
            onRemove={() => onChange({ ...block, rows: removeItem(rows, i) })}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start text-base"
        onClick={() =>
          onChange({ ...block, rows: [...rows, { id: newId(), role: '', d1: '', p1: '', d2: '', p2: '' }] })
        }
      >
        <Plus /> 행 추가
      </Button>
    </div>
  )
}
