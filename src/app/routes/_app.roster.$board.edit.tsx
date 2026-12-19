import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { type BoardSearch, loadBoard, parseBoardSearch } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { loadRosterNotice } from '@/features/rule-run/api/roster-notice.server'
import { RosterNoticeBanner } from '@/features/rule-run/ui/roster-notice'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { ModeToggle } from '@/shared/ui/mode-toggle'
import { PageHeader } from '@/shared/ui/page-header'
import { HistoryButton, HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { DutyGrid } from '@/widgets/duty-grid/ui/duty-grid'

const loadEditableBoard = createServerFn()
  .validator((input: { board: BoardId } & BoardSearch) => input)
  .handler(async ({ data: { board, ...search } }) => {
    const { supabase } = await guardPage(`/roster/${board}/edit`, 'editor')
    const today = seoulToday()
    const [data, notice] = await Promise.all([
      loadBoard(supabase, board, search, today, true),
      loadRosterNotice(supabase, board, today),
    ])
    return { ...data, notice }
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
    <main className="mx-auto flex min-h-0 w-full max-w-320 flex-1 flex-col">
      <PageHeader
        title={BOARD_LABELS[data.boardId]}
        className="flex-nowrap gap-x-1 md:gap-x-2"
        actions={
          <>
            <HistorySheet board={data.boardId} trigger={<HistoryButton />} />
            <ModeToggle editing href={`/roster/${data.boardId}`} />
          </>
        }
      />
      {data.notice && <RosterNoticeBanner board={data.boardId} notice={data.notice} />}
      <DutyGrid key={data.boardId} {...data} canEdit />
    </main>
  )
}
