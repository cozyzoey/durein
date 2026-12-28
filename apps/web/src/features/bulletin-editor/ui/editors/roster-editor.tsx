import { Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { newId } from '@/entities/bulletin/model/ids'
import type { RosterBlock, RosterRow } from '@/entities/bulletin/model/types'
import { BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { Button } from '@durein/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@durein/ui/select'

import { loadRosterRows } from '../../api/load-roster'
import { type RowColumn, RowList, TextField } from './fields'

const COLUMNS: RowColumn<RosterRow>[] = [
  { key: 'role', label: '역할', track: 'minmax(0,1.2fr)', narrow: 'col-span-2 col-start-1 row-start-1', strong: true },
  { key: 'd1', label: '날짜', track: '5.5rem', narrow: 'col-start-1 row-start-2' },
  { key: 'p1', label: '담당', track: 'minmax(0,1fr)', narrow: 'col-start-2 row-start-2' },
  { key: 'd2', label: '다음 날짜', track: '5.5rem', narrow: 'col-start-1 row-start-3' },
  { key: 'p2', label: '다음 담당', track: 'minmax(0,1fr)', narrow: 'col-start-2 row-start-3' },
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <TextField
          className="min-w-0 flex-1 basis-64"
          label="표 제목"
          value={block.label}
          onChange={(v) => onChange({ ...block, label: v })}
        />
        <Select value={boardId} onValueChange={(v) => onChange({ ...block, boardId: v as BoardId })}>
          <SelectTrigger
            className="bg-card w-32 rounded-xl border-transparent text-base shadow-[0_1px_2px_rgb(25_31_40/0.06)] data-[size=default]:h-12"
            aria-label="불러올 표"
          >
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
          <Button
            type="button"
            variant="outline"
            className="h-12 rounded-xl text-base"
            onClick={handleLoad}
            pending={loading}
          >
            <Download /> {loading ? '불러오는 중' : '표에서 불러오기'}
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-base">
        불러온 뒤에도 칸을 직접 고칠 수 있어요. 발행하면 이 내용 그대로 남아요.
      </p>
      <RowList
        rows={rows}
        onChange={(next) => onChange({ ...block, rows: next })}
        columns={COLUMNS}
        make={() => ({ id: newId(), role: '', d1: '', p1: '', d2: '', p2: '' })}
        addLabel="줄 추가"
      />
    </div>
  )
}
