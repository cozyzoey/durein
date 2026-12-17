import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { type BoardSearch, loadBoard, parseBoardSearch } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { DutyGrid } from '@/widgets/duty-grid/ui/duty-grid'

const loadEditableBoard = createServerFn()
  .validator((input: { board: BoardId } & BoardSearch) => input)
  .handler(async ({ data: { board, ...search } }) => {
    const { supabase } = await guardPage(`/roster/${board}/edit`, 'editor')
    return loadBoard(supabase, board, search, seoulToday(), true)
  })

export const Route = createFileRoute('/_app/roster/$board/edit')({
  validateSearch: parseBoardSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadEditableBoard({ data: { board: params.board, ...deps } })
  },
  head: ({ params }) => pageHead(isBoardId(params.board) ? `${BOARD_LABELS[params.board]} 편집` : '표'),
  component: RosterEditPage,
})

function RosterEditPage() {
  const data = Route.useLoaderData()
  return (
    <main className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeader
        title={`${BOARD_LABELS[data.boardId]} 편집`}
        description="편집을 켜고 칸을 누르면 고칠 수 있어요. 공개 전 주는 편집자에게만 보여요."
        actions={
          <>
            <Button asChild variant="outline" className="h-11 text-base">
              <AppLink href={`/roster/${data.boardId}/rules`}>배정 규칙</AppLink>
            </Button>
            <Button asChild variant="outline" className="h-11 text-base">
              <AppLink href={`/settings/duty-pools?board=${data.boardId}`}>후보 풀</AppLink>
            </Button>
            <HistorySheet
              board={data.boardId}
              trigger={
                <Button variant="outline" className="h-11 text-base">
                  변경 이력
                </Button>
              }
            />
            <Button asChild variant="ghost" className="h-11 text-base">
              <AppLink href={`/roster/${data.boardId}`}>읽기 화면</AppLink>
            </Button>
          </>
        }
      />
      <DutyGrid key={data.boardId} {...data} canEdit />
    </main>
  )
}
