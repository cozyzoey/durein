import { useState } from 'react'
import { toast } from 'sonner'

import type { BoardId, DutyRole } from '@/entities/duty/model/types'
import { useViewer } from '@durein/platform/use-viewer'
import { deleteRole, saveRole } from '@/features/duty-edit/api/mutations'
import { canSeeUnreleased } from '@durein/platform/release'
import { useReturnFocus } from '@durein/ui/lib/use-return-focus'
import { Button } from '@durein/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@durein/ui/dialog'
import { Input } from '@durein/ui/input'
import { Label } from '@durein/ui/label'

export type RoleDraft = Partial<DutyRole> & { board_id: BoardId }

function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: number
  onChange: (v: number) => void
  hint: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-base">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="h-11 text-base"
      />
      <span className="text-muted-foreground text-sm">{hint}</span>
    </div>
  )
}

export function RoleDialog({
  draft,
  onClose,
  onSaved,
}: {
  draft: RoleDraft | null
  onClose: () => void
  onSaved: () => void
}) {
  const returnFocus = useReturnFocus()
  const { viewer } = useViewer()
  const [form, setForm] = useState<RoleDraft | null>(draft)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [source, setSource] = useState(draft)
  if (source !== draft) {
    setSource(draft)
    setForm(draft)
    setConfirmDelete(false)
  }

  if (!form) return null

  async function handleSave() {
    if (!form?.name?.trim()) return
    setBusy('save')
    try {
      await saveRole({
        id: form.id,
        board_id: form.board_id,
        name: form.name.trim(),
        group_name: form.group_name?.trim() ?? '',
        day_offset: form.day_offset ?? 0,
        bulletin_week_offset: form.bulletin_week_offset ?? 0,
        sort: form.sort ?? 0,
        valid_from: form.valid_from || null,
        valid_to: form.valid_to || null,
      })
      toast.success('역할을 저장했어요.')
      onSaved()
      onClose()
    } catch {
      toast.error('저장하지 못했어요.')
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete() {
    if (!form?.id) return
    setBusy('delete')
    try {
      await deleteRole(form.id)
      toast.success('역할을 지웠어요.')
      onSaved()
      onClose()
    } catch {
      toast.error('지우지 못했어요.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...returnFocus} className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">{form.id ? '역할 고치기' : '역할 추가'}</DialogTitle>
          <DialogDescription className="text-base">
            표의 행 하나예요. 그만 쓰는 역할은 끝나는 날을 넣으면 이후 기간에서 빠져요.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role-name" className="text-base">
              역할 이름
            </Label>
            <Input
              id="role-name"
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role-group" className="text-base">
              묶음
            </Label>
            <Input
              id="role-group"
              value={form.group_name ?? ''}
              onChange={(e) => setForm({ ...form, group_name: e.target.value })}
              className="h-11 text-base"
            />
          </div>
          <NumberField
            id="role-day"
            label="날짜 차이(일)"
            value={form.day_offset ?? 0}
            onChange={(v) => setForm({ ...form, day_offset: v })}
            hint="주일 기준. 금요일 전날 모임은 -2, 토요일은 6"
          />
          {canSeeUnreleased(viewer) && (
            <NumberField
              id="role-week"
              label="주보 표기 기준(주)"
              value={form.bulletin_week_offset ?? 0}
              onChange={(v) => setForm({ ...form, bulletin_week_offset: v })}
              hint="주보에 이번 주부터면 0, 다음 주부터면 1"
            />
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role-from" className="text-base">
              시작일
            </Label>
            <Input
              id="role-from"
              type="date"
              value={form.valid_from ?? ''}
              onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role-to" className="text-base">
              끝나는 날
            </Label>
            <Input
              id="role-to"
              type="date"
              value={form.valid_to ?? ''}
              onChange={(e) => setForm({ ...form, valid_to: e.target.value })}
              className="h-11 text-base"
            />
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          {form.id ? (
            confirmDelete ? (
              <Button
                variant="destructive"
                className="h-11 text-base"
                disabled={!!busy}
                pending={busy === 'delete'}
                onClick={handleDelete}
              >
                배정까지 모두 지우기
              </Button>
            ) : (
              <Button
                variant="ghost"
                className="text-destructive h-11 text-base"
                onClick={() => setConfirmDelete(true)}
              >
                역할 지우기
              </Button>
            )
          ) : (
            <span />
          )}
          <Button
            className="h-11 text-base"
            disabled={!!busy || !form.name?.trim()}
            pending={busy === 'save'}
            onClick={handleSave}
          >
            저장
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
