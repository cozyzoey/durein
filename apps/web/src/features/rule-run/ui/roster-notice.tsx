import { ChevronDown, TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import type { BoardId } from '@/entities/duty/model/types'
import { AppLink } from '@durein/ui/app-link'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'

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
  const changed = describe(notice)
  const [open, setOpen] = useState(false)
  const summary = [notice.held > 0 && `검사에 걸린 칸 ${notice.held}개`, changed && '후보가 바뀌었어요']
  return (
    <div
      role="status"
      className="border-amber-300 bg-amber-50 text-base max-md:border-y md:mx-4 md:mb-3 md:flex md:items-center md:justify-between md:gap-3 md:rounded-lg md:border md:p-4"
    >
      <button
        type="button"
        aria-expanded={open}
        className="flex h-11 w-full items-center gap-2 px-4 text-left font-semibold md:hidden"
        onClick={() => setOpen(!open)}
      >
        <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{summary.filter(Boolean).join(', ')}</span>
        <ChevronDown className={cn('size-5 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <div className={cn('flex flex-col gap-1 max-md:px-4 max-md:pb-3', !open && 'max-md:hidden')}>
        {notice.held > 0 && (
          <p className="font-semibold">
            매주 자동 배정에서 검사에 걸린 칸이 {notice.held}개 있어 그 주는 공개하지 않았어요. 확인하고 공개해 주세요.
          </p>
        )}
        {changed && (
          <>
            <p className="font-semibold">후보가 바뀌어서 앞으로의 배정을 고쳐야 해요.</p>
            <p>{changed}. 2주 뒤부터 다시 만들고, 그전 2주는 그대로 둬요.</p>
          </>
        )}
      </div>
      {changed && (
        <Button asChild className={cn('h-11 shrink-0 text-base max-md:mx-4 max-md:mb-3', !open && 'max-md:hidden')}>
          <AppLink href={`/roster/${board}/edit?panel=rules&redo=1`}>다시 만들어 보기</AppLink>
        </Button>
      )}
    </div>
  )
}
