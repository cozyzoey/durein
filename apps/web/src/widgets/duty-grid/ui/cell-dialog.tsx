import { useState } from 'react'
import { toast } from 'sonner'

import type { DutyRole } from '@/entities/duty/model/types'
import type { GridColumn } from '@/entities/duty/model/grid'
import { setCells } from '@/features/duty-edit/api/mutations'
import { shortDateWithDay } from '@durein/platform/dates'
import { Button } from '@durein/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@durein/ui/dialog'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@durein/ui/select'

export type CellTarget = { role: DutyRole; column: GridColumn; value: string; actual: string }

export function CellDialog({
  target,
  onClose,
  editable,
  suggestions,
  columns,
  valueAt,
  onSaved,
}: {
  target: CellTarget | null
  onClose: () => void
  editable: boolean
  suggestions: string[]
  columns: GridColumn[]
  valueAt: (roleId: string, date: string) => string
  onSaved: (changes: { role_id: string; date: string; value: string }[]) => void
}) {
  const [value, setValue] = useState(target?.value ?? '')
  const [swapWith, setSwapWith] = useState('')
  const [busy, setBusy] = useState<'save' | 'clear' | 'swap' | null>(null)

  const [source, setSource] = useState(target)
  if (source !== target) {
    setSource(target)
    if (target) {
      setValue(target.value)
      setSwapWith('')
    }
  }

  async function save(items: { role_id: string; date: string; value: string }[], action: 'save' | 'clear' | 'swap') {
    setBusy(action)
    try {
      await setCells(items, action === 'swap' ? 'swap' : 'manual')
      onSaved(items)
      toast.success(action === 'swap' ? '맞바꿨어요.' : '저장했어요.')
      onClose()
    } catch {
      toast.error('저장하지 못했어요.')
    } finally {
      setBusy(null)
    }
  }

  if (!target) return null
  const { role, column } = target
  const swapValue = swapWith ? valueAt(role.id, swapWith) : ''
  const filtered = suggestions.filter((s) => s !== value).slice(0, 24)

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">
            {role.group_name ? `${role.group_name} ` : ''}
            {role.name}
          </DialogTitle>
          <DialogDescription className="text-base">
            {shortDateWithDay(target.actual)}
            {column.label ? ` · ${column.label}` : ''}
            {column.status === 'published' ? ' · 공개됨' : ' · 공개 전'}
          </DialogDescription>
        </DialogHeader>
        {editable ? (
          <div className="flex flex-col gap-4">
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void save([{ role_id: role.id, date: column.date, value }], 'save')
              }}
            >
              <Label htmlFor="cell-value" className="text-base">
                담당
              </Label>
              <div className="flex gap-2">
                <Input
                  id="cell-value"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="h-11 text-base"
                  autoFocus
                />
                <Button
                  type="submit"
                  className="h-11 text-base"
                  disabled={!!busy || value === target.value}
                  pending={busy === 'save'}
                >
                  저장
                </Button>
              </div>
              {filtered.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {filtered.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setValue(name)}
                      className="hover:bg-accent h-11 rounded-full border px-3 text-base"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              {target.value && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive h-11 self-start text-base"
                  disabled={!!busy}
                  pending={busy === 'clear'}
                  onClick={() => void save([{ role_id: role.id, date: column.date, value: '' }], 'clear')}
                >
                  칸 비우기
                </Button>
              )}
            </form>
            <div className="flex flex-col gap-2 border-t pt-4">
              <Label className="text-base">다른 주와 바꾸기</Label>
              <div className="flex gap-2">
                <Select value={swapWith} onValueChange={setSwapWith}>
                  <SelectTrigger className="h-11 flex-1 text-base" aria-label="바꿀 날짜">
                    <SelectValue placeholder="날짜 고르기" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {columns
                      .filter((c) => c.date !== column.date)
                      .map((c) => (
                        <SelectItem key={c.date} value={c.date} className="text-base">
                          {shortDateWithDay(c.date)} {valueAt(role.id, c.date) || '(빈칸)'}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 text-base"
                  disabled={!!busy || !swapWith}
                  pending={busy === 'swap'}
                  onClick={() =>
                    void save(
                      [
                        { role_id: role.id, date: column.date, value: swapValue },
                        { role_id: role.id, date: swapWith, value: target.value },
                      ],
                      'swap',
                    )
                  }
                >
                  맞바꾸기
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xl font-semibold">{target.value || '비어 있음'}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}
