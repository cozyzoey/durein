import { createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { listRoles } from '@/entities/duty/api/queries'
import { defaultPeriod, periodRange } from '@/entities/duty/model/period'
import { BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { buildPresets, lastFilledDate } from '@/features/rule-run/api/roster-notice.server'
import { type SavedSpec, RuleWorkspace } from '@/features/rule-run/ui/rule-workspace'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PageBody, PageHeader } from '@/shared/ui/page-header'

const loadRules = createServerFn()
  .validator((board: BoardId) => board)
  .handler(async ({ data: board }) => {
    const { supabase } = await guardPage(`/roster/${board}/rules`, 'editor')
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
    const lastFilled = await lastFilledDate(
      supabase,
      roles.map((r) => r.id),
      today,
    )
    return {
      board,
      roles,
      specs: (data ?? []) as SavedSpec[],
      defaultFrom: from < today ? today : from,
      defaultTo: to,
      presets: buildPresets(today, lastFilled),
    }
  })

export const Route = createFileRoute('/_app/roster/$board/rules')({
  validateSearch: (search: Record<string, unknown>): { redo?: boolean } => (search.redo ? { redo: true } : {}),
  loader: ({ params }) => {
    if (!isBoardId(params.board)) throw notFound()
    return loadRules({ data: params.board })
  },
  head: () => pageHead('배정 규칙'),
  component: RulesPage,
})

function RulesPage() {
  const { board, roles, specs, defaultFrom, defaultTo, presets } = Route.useLoaderData()
  const { redo } = Route.useSearch()
  return (
    <main className="flex w-full flex-1 flex-col">
      <PageHeader
        title={`${BOARD_LABELS[board]} 배정 규칙`}
        description="역할마다 채우는 방식을 정하고, 미리 본 다음 적용해요."
        actions={
          <Button asChild variant="outline" className="h-11 text-base">
            <AppLink href={`/roster/${board}/edit`}>표로 돌아가기</AppLink>
          </Button>
        }
      />
      <PageBody>
        <RuleWorkspace
          boardId={board}
          roles={roles}
          specs={specs}
          defaultFrom={defaultFrom}
          defaultTo={defaultTo}
          presets={presets}
          autoRedo={!!redo}
        />
      </PageBody>
    </main>
  )
}
