import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { listAssignments, listCandidateNames, listChangedCells, listDates, listRoles } from '@/entities/duty/api/queries'
import { buildColumns } from '@/entities/duty/model/grid'
import { defaultPeriod, isPeriod, periodRange } from '@/entities/duty/model/period'
import { BOARD_LABELS, cellKey, isBoardId } from '@/entities/duty/model/types'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { seoulToday } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { DutyGrid } from '@/widgets/duty-grid/ui/duty-grid'

export async function generateMetadata({ params }: PageProps<'/roster/[board]'>): Promise<Metadata> {
  const { board } = await params
  return { title: isBoardId(board) ? BOARD_LABELS[board] : '표' }
}

export default async function RosterPage({ params, searchParams }: PageProps<'/roster/[board]'>) {
  const { board } = await params
  if (!isBoardId(board)) notFound()
  const query = await searchParams
  const today = seoulToday()
  const fallback = defaultPeriod(today)
  const year = Number(query.year) >= 2000 && Number(query.year) <= 2100 ? Number(query.year) : fallback.year
  const period = isPeriod(query.period) ? query.period : fallback.period
  const { from, to } = periodRange(year, period)

  const viewer = await getViewer()
  const supabase = await createClient()
  const roles = await listRoles(supabase, board)
  const roleIds = roles.map((r) => r.id)
  const [dates, assignments, changed, candidates] = await Promise.all([
    listDates(supabase, board, from, to),
    listAssignments(supabase, roleIds, from, to),
    listChangedCells(supabase, board, from, to),
    viewer.isEditor ? listCandidateNames(supabase, roleIds, today) : Promise.resolve([]),
  ])
  const columns = buildColumns(from, to, dates)
  const suggestions: Record<string, string[]> = {}
  for (const c of candidates) {
    const name = c.people?.name ?? c.label
    if (name) (suggestions[c.role_id] ??= []).push(name)
  }

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeader
        title={BOARD_LABELS[board]}
        description="역할이 행, 날짜가 열이에요. 이름을 찾으면 그 칸만 강조돼요."
        actions={
          viewer.isEditor && (
            <>
              <Button asChild variant="outline" className="h-11 text-base">
                <Link href={`/roster/${board}/rules`}>배정 규칙</Link>
              </Button>
              <Button asChild variant="outline" className="h-11 text-base">
                <Link href={`/settings/duty-pools?board=${board}`}>후보 풀</Link>
              </Button>
            </>
          )
        }
      />
      <DutyGrid
        boardId={board}
        roles={roles}
        columns={columns}
        assignments={assignments}
        changedKeys={changed.map((c) => cellKey(c.role_id, c.date))}
        suggestions={suggestions}
        canEdit={viewer.isEditor}
        today={today}
        year={year}
        period={period}
        from={from}
        to={to}
      />
    </main>
  )
}
