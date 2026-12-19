import type { BoardId } from '@/entities/duty/model/types'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'

import type { RosterNotice } from '../api/roster-notice.server'

function describe(notice: RosterNotice) {
  return [
    notice.removed > 0 && `후보에서 빠진 사람이 배정된 칸 ${notice.removed}개`,
    notice.renamed > 0 && `이름이 바뀐 칸 ${notice.renamed}개`,
    notice.added.length > 0 && `새 후보 ${notice.added.join(', ')}`,
  ]
    .filter(Boolean)
    .join(', ')
}

export function RosterNoticeBanner({ board, notice }: { board: BoardId; notice: RosterNotice }) {
  return (
    <div
      role="status"
      className="mx-4 mb-3 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-base md:flex-row md:items-center md:justify-between dark:bg-amber-950/30"
    >
      <div className="flex flex-col gap-1">
        <p className="font-semibold">후보가 바뀌어서 앞으로의 순서를 고쳐야 해요.</p>
        <p>{describe(notice)}. 2주 뒤부터 지금 순서를 이어서 다시 만들고, 그전 2주는 그대로 둬요.</p>
      </div>
      <Button asChild className="h-11 shrink-0 text-base">
        <AppLink href={`/roster/${board}/rules?redo=1#rule-preview`}>바뀐 순서 미리 보기</AppLink>
      </Button>
    </div>
  )
}
