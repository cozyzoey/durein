import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { listRoles } from '@/entities/duty/api/queries'
import { defaultPeriod, periodRange } from '@/entities/duty/model/period'
import { BOARD_LABELS, isBoardId } from '@/entities/duty/model/types'
import { getViewer } from '@/entities/viewer/api/get-viewer'
import { type SavedSpec, RuleWorkspace } from '@/features/rule-run/ui/rule-workspace'
import { seoulToday } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '배정 규칙' }

export default async function RulesPage({ params }: PageProps<'/roster/[board]/rules'>) {
  const { board } = await params
  if (!isBoardId(board)) notFound()
  const viewer = await getViewer()
  if (!viewer.isEditor) redirect(`/roster/${board}`)
  const supabase = await createClient()
  const [roles, { data }] = await Promise.all([
    listRoles(supabase, board),
    supabase
      .from('rule_specs')
      .select('id, name, version, spec, created_at')
      .eq('board_id', board)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  const today = seoulToday()
  const next = defaultPeriod(today)
  const { from, to } = periodRange(next.year, next.period)

  return (
    <main className="flex w-full flex-1 flex-col">
      <PageHeader
        title={`${BOARD_LABELS[board]} 배정 규칙`}
        description="역할마다 채우는 방식을 정하고, 미리 본 다음 적용해요."
        actions={
          <Button asChild variant="outline" className="h-11 text-base">
            <Link href={`/roster/${board}`}>표로 돌아가기</Link>
          </Button>
        }
      />
      <RuleWorkspace
        boardId={board}
        roles={roles}
        specs={(data ?? []) as SavedSpec[]}
        defaultFrom={from < today ? today : from}
        defaultTo={to}
      />
    </main>
  )
}
