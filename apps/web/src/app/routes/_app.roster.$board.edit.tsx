import { createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useRef } from 'react'

import { loadBoard } from '@/entities/duty/api/load-board'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardPage } from '@durein/platform/viewer.server'
import { loadPools } from '@/features/pool-manage/api/load-pools.server'
import { loadRules } from '@/features/rule-run/api/load-rules.server'
import { loadRosterNotice } from '@/features/rule-run/api/roster-notice.server'
import { RosterNoticeBanner } from '@/features/rule-run/ui/roster-notice'
import { isReleasedBoard } from '@durein/platform/release'
import { seoulToday } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { ModeToggle } from '@durein/ui/mode-toggle'
import { PageHeader } from '@durein/ui/page-header'
import { HistoryButton, HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'
import { readLeftDate } from '@/widgets/duty-grid/lib/visible-date'
import { BoardTitle, DutyGrid, useVisibleYear } from '@/widgets/duty-grid/ui/duty-grid'
import {
  type RosterPanel,
  type RosterPanelData,
  RosterPanelDialog,
} from '@/widgets/roster-panel/ui/roster-panel-dialog'

type EditSearch = { panel?: RosterPanel; redo?: boolean }

function parseEditSearch(search: Record<string, unknown>): EditSearch {
  const panel = search.panel === 'pools' || search.panel === 'rules' ? search.panel : undefined
  return { panel, redo: panel === 'rules' && !!search.redo ? true : undefined }
}

const loadEditableBoard = createServerFn()
  .validator((input: { board: BoardId; panel?: RosterPanel }) => input)
  .handler(async ({ data: { board, panel } }) => {
    const { supabase } = await guardPage(`/roster/${board}/edit`, isReleasedBoard(board) ? 'editor' : 'unreleased')
    const today = seoulToday()
    const [data, notice, panelData] = await Promise.all([
      loadBoard(supabase, board, today, 'edit'),
      loadRosterNotice(supabase, board, today),
      panel === 'pools' && board === 'serving'
        ? loadPools(supabase, today).then((pools): RosterPanelData => ({ kind: 'pools', pools }))
        : panel === 'rules'
          ? loadRules(supabase, board, today).then((rules): RosterPanelData => ({ kind: 'rules', rules }))
          : null,
    ])
    return { ...data, notice, panelData }
  })

export const Route = createFileRoute('/_app/roster/$board/edit')({
  validateSearch: parseEditSearch,
  loaderDeps: ({ search: { panel } }) => ({ panel }),
  loader: ({ params, deps }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadEditableBoard({ data: { board: params.board, ...deps } })
  },
  head: ({ params }) => pageHead(isBoardId(params.board) ? `${BOARD_LABELS[params.board]} 편집` : '표'),
  component: RosterEditPage,
})

function RosterEditPage() {
  const { panelData, ...data } = Route.useLoaderData()
  const { redo } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [year, setYear] = useVisibleYear(data.columns, data.today)
  const scroller = useRef<HTMLDivElement>(null)
  const startDate = useLocation({ select: ({ state }) => state.rosterDate })

  function getState() {
    return { rosterDate: scroller.current ? readLeftDate(scroller.current) : undefined }
  }

  function setPanel(panel: RosterPanel | undefined) {
    void navigate({ search: (prev) => ({ ...prev, panel, redo: undefined }), resetScroll: false })
  }

  return (
    <main className="flex h-dvh w-full flex-none flex-col max-md:-mb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <DutyGrid
        key={data.boardId}
        {...data}
        canEdit
        scroller={scroller}
        startDate={startDate}
        onOpenPanel={setPanel}
        onYearChange={setYear}
        renderHeader={({ assistant, menu }) => (
          <>
            <PageHeader
              title={<BoardTitle title={BOARD_LABELS[data.boardId]} year={year} />}
              className="max-w-none justify-end gap-x-1 md:gap-x-2 md:px-6 lg:px-6"
              actions={
                <>
                  {assistant}
                  <HistorySheet
                    board={data.boardId}
                    trigger={
                      <HistoryButton className="max-lg:order-last max-md:hidden md:max-lg:w-11 md:max-lg:px-0 max-lg:[&>span]:sr-only" />
                    }
                  />
                  <ModeToggle editing href={`/roster/${data.boardId}`} getState={getState} />
                  {menu}
                </>
              }
            />
            {data.notice && <RosterNoticeBanner board={data.boardId} notice={data.notice} />}
          </>
        )}
      />
      <RosterPanelDialog board={data.boardId} data={panelData} redo={!!redo} onClose={() => setPanel(undefined)} />
    </main>
  )
}
