import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'

import type { BoardId } from '@/entities/duty/model/types'
import { shortDateWithDay } from '@durein/platform/dates'
import { Button } from '@durein/ui/button'

import { applyAssistChanges } from '../api/apply-changes'
import { type ChangeSet, roleLabel } from '../model/changes'

function shown(value: string) {
  return value || '(빈칸)'
}

export function changeLines(changes: ChangeSet) {
  return [
    ...changes.roles.map((r) =>
      r.action === 'add'
        ? `역할 추가: ${roleLabel(r)}${r.scheduled ? '' : ' (자동 배정 안 함)'}`
        : `역할 수정: ${roleLabel(r.before)} → ${roleLabel(r)}${r.scheduled === r.before.scheduled ? '' : r.scheduled ? ', 자동 배정' : ', 자동 배정 안 함'}`,
    ),
    ...changes.candidates.map((c) => `${c.role} 후보 ${c.action === 'add' ? '추가' : '제거'}: ${c.name}`),
    ...changes.cells.map(
      (c) =>
        `${shortDateWithDay(c.date)} ${c.role}: ${shown(c.before)} → ${shown(c.value)}${c.published ? ' (공개된 날짜)' : ''}`,
    ),
    ...changes.dates.map((d) =>
      [
        'label' in d ? `${shortDateWithDay(d.date)} 이름: ${d.label ?? '(지움)'}` : null,
        'skip' in d ? `${shortDateWithDay(d.date)} ${d.skip ? '비우기' : '비우기 해제'}` : null,
      ]
        .filter(Boolean)
        .join(', '),
    ),
    ...changes.status.map((s) => `${shortDateWithDay(s.date)} ${s.status === 'published' ? '공개' : '공개 취소'}`),
  ]
}

export function ChangesCard({
  boardId,
  changes,
  applied,
  disabled,
  onApplied,
}: {
  boardId: BoardId
  changes: ChangeSet
  applied: boolean
  disabled: boolean
  onApplied: () => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lines = changeLines(changes)

  async function apply() {
    setBusy(true)
    setError(null)
    try {
      const { summary: _, ...rest } = changes
      const result = await applyAssistChanges({ data: { boardId, ...rest } })
      if (!result.ok) {
        setError(result.message)
        return
      }
      onApplied()
      await router.invalidate()
    } catch {
      setError('적용하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-background flex flex-col gap-2 rounded-md border p-3">
      <p className="font-medium">바꿀 내용 {lines.length}건</p>
      {changes.summary && <p className="whitespace-pre-line">{changes.summary}</p>}
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {error && <p className="text-destructive">{error}</p>}
      {applied ? (
        <p className="text-muted-foreground">적용했어요. 변경 이력에 내 이름으로 남아요.</p>
      ) : (
        <Button className="h-11 text-base" onClick={apply} disabled={disabled} pending={busy}>
          {busy ? '적용하는 중' : '적용'}
        </Button>
      )}
    </div>
  )
}
