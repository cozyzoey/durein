import { useState } from 'react'

import { shortDateWithDay } from '@durein/platform/dates'
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'
import { Button } from '@durein/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@durein/ui/dialog'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

type State = { kind: 'label' | 'new'; date: string; label: string }

export function DateDialogs({
  state,
  onClose,
  onSave,
}: {
  state: State
  onClose: () => void
  onSave: (date: string, patch: { label: string | null; skip?: boolean }) => void
}) {
  const returnFocus = useReturnFocus()
  const [date, setDate] = useState(state.date)
  const [label, setLabel] = useState(state.label)
  const isNew = state.kind === 'new'

  function save() {
    if (isNew) onSave(date, { label: label.trim() || null, skip: false })
    else onSave(state.date, { label: label.trim() || null })
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...returnFocus} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg">
            {isNew ? '특별 날짜 열 추가' : `${shortDateWithDay(state.date)} 이름`}
          </DialogTitle>
        </DialogHeader>
        {isNew ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-col-date" className="text-base">
              날짜
            </Label>
            <Input
              id="new-col-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 text-base"
            />
            <Label htmlFor="new-col-label" className="text-base">
              이름
            </Label>
            <Input
              id="new-col-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="예: 송구영신예배"
              className="h-11 text-base"
            />
          </div>
        ) : (
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="예: 성탄절, 신년부흥회"
            className="h-11 text-base"
          />
        )}
        <DialogFooter>
          <Button className="h-11 text-base" disabled={isNew && !date} onClick={save}>
            {isNew ? '추가' : '저장'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
