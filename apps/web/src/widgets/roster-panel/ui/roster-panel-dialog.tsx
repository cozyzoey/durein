import { useState } from 'react'

import { BOARD_LABELS, type BoardId, DUTY_LABELS } from '@/entities/duty/model/types'
import type { PoolsData } from '@/features/pool-manage/api/load-pools.server'
import { PoolEditor } from '@/features/pool-manage/ui/pool-editor'
import type { RulesData } from '@/features/rule-run/api/load-rules.server'
import { RuleDocWorkspace } from '@/features/rule-run/ui/rule-doc-workspace'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@durein/ui/dialog'

export type RosterPanel = 'pools' | 'rules'

export type RosterPanelData = { kind: 'pools'; pools: PoolsData } | { kind: 'rules'; rules: RulesData }

export function RosterPanelDialog({
  board,
  data,
  redo,
  onClose,
}: {
  board: BoardId
  data: RosterPanelData | null
  redo: boolean
  onClose: () => void
}) {
  const [last, setLast] = useState(data)
  if (data && data !== last) setLast(data)
  const shown = data ?? last
  return (
    <Dialog open={!!data} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 max-sm:h-dvh max-sm:max-w-none max-sm:rounded-none max-sm:border-0 sm:max-w-6xl">
        <DialogHeader className="border-b px-4 py-4 pr-14 text-left sm:px-6 sm:pr-14">
          <DialogTitle className="text-xl font-bold md:text-2xl">
            {shown?.kind === 'pools' ? `${DUTY_LABELS[board]} 담당자` : `${BOARD_LABELS[board]} 배정 규칙`}
          </DialogTitle>
          <DialogDescription className="text-base">
            {shown?.kind === 'pools'
              ? `${BOARD_LABELS[board]} 자동 배정은 이 안에서만 골라요. 빼면 지우지 않고 오늘 날짜로 끝내요.`
              : '규칙을 글로 적어 두면 AI가 읽고 배정해요. 미리 본 다음 적용해요.'}
          </DialogDescription>
        </DialogHeader>
        {shown?.kind === 'pools' && <PoolEditor board={board} {...shown.pools} />}
        {shown?.kind === 'rules' && (
          <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            <RuleDocWorkspace boardId={board} {...shown.rules} autoRedo={redo} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
