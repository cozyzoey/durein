import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { ArrowDown, ArrowUp, X } from 'lucide-react'

import { listRoles } from '@/entities/duty/api/queries'
import { BOARD_IDS, BOARD_LABELS, type BoardId, isBoardId } from '@/entities/duty/model/types'
import { guardPage } from '@/entities/viewer/api/viewer.server'
import { endCandidate, moveCandidate } from '@/features/pool-manage/api/actions'
import { type CandidateOption, CandidatePicker } from '@/features/pool-manage/ui/candidate-picker'
import { seoulToday } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { useFormAction } from '@/shared/lib/use-form-action'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'

type CandidateRow = {
  id: string
  role_id: string
  person_id: string | null
  unit_id: string | null
  label: string | null
  position: number
  people: { name: string } | null
  units: { unit_names: { name: string; valid_from: string }[] } | null
}

const KIND_HINTS: Record<string, string> = { team: '팀', department: '부서', group: '묶음' }

function latestName(names: { name: string; valid_from: string }[]) {
  return [...names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]?.name ?? '?'
}

function candidateName(c: CandidateRow) {
  if (c.people) return c.people.name
  if (c.units) return latestName(c.units.unit_names)
  return c.label ?? '?'
}

const loadPools = createServerFn()
  .validator((board: BoardId) => board)
  .handler(async ({ data: board }) => {
    const { supabase } = await guardPage(`/settings/duty-pools?board=${board}`, 'editor')
    const today = seoulToday()
    const roles = await listRoles(supabase, board)
    const [{ data }, { data: people }, { data: units }] = await Promise.all([
      supabase
        .from('duty_role_candidates')
        .select('id, role_id, person_id, unit_id, label, position, people(name), units(unit_names(name, valid_from))')
        .in(
          'role_id',
          roles.map((r) => r.id),
        )
        .lte('valid_from', today)
        .or(`valid_to.is.null,valid_to.gte.${today}`)
        .order('position'),
      supabase.from('people').select('id, name').eq('active', true).order('name'),
      supabase
        .from('units')
        .select('id, kind, active_to, unit_names(name, valid_from)')
        .or(`active_to.is.null,active_to.gte.${today}`),
    ])
    const options: CandidateOption[] = [
      ...((units ?? []) as { id: string; kind: string; unit_names: { name: string; valid_from: string }[] }[]).map(
        (u) => ({
          key: `u:${u.id}`,
          kind: 'unit' as const,
          id: u.id,
          name: latestName(u.unit_names),
          hint: KIND_HINTS[u.kind],
        }),
      ),
      ...(people ?? []).map((p) => ({
        key: `p:${p.id}`,
        kind: 'person' as const,
        id: p.id as string,
        name: p.name as string,
      })),
    ]
    return { board, roles, options, candidates: (data ?? []) as unknown as CandidateRow[] }
  })

export const Route = createFileRoute('/_app/settings/duty-pools')({
  validateSearch: (search: Record<string, unknown>): { board?: BoardId } =>
    isBoardId(search.board) ? { board: search.board } : {},
  loaderDeps: ({ search }) => ({ board: search.board ?? 'serving' }),
  loader: ({ deps }) => loadPools({ data: deps.board }),
  head: () => pageHead('후보 풀'),
  component: DutyPoolsPage,
})

function DutyPoolsPage() {
  const { board, roles, options, candidates } = Route.useLoaderData()
  const actions = {
    moveCandidate: useFormAction(moveCandidate),
    endCandidate: useFormAction(endCandidate),
  }
  return (
    <main className="mx-auto w-full max-w-4xl pb-10">
      <PageHeader
        title="섬김별 후보 풀"
        description="자동 배정은 이 안에서만 골라요. 빼면 지우지 않고 오늘 날짜로 끝내요."
        actions={BOARD_IDS.map((b) => (
          <AppLink
            key={b}
            href={`/settings/duty-pools?board=${b}`}
            className={cn(
              'flex h-11 items-center rounded-full border px-4 text-base',
              b === board && 'border-primary bg-primary text-primary-foreground',
            )}
          >
            {BOARD_LABELS[b]}
          </AppLink>
        ))}
      />
      <div className="flex flex-col gap-4 px-4 lg:px-8">
        {roles.map((role) => {
          const list = candidates.filter((c) => c.role_id === role.id)
          return (
            <section key={role.id} className="flex flex-col gap-3 rounded-lg border p-4">
              <h2 className="text-lg font-bold">
                <span className="text-muted-foreground">{role.group_name}</span> {role.name}
                {!role.scheduled && (
                  <span className="text-muted-foreground ml-2 text-base font-normal">(고정 섬김)</span>
                )}
              </h2>
              <ol className="flex flex-wrap gap-2">
                {list.map((c, i) => (
                  <li key={c.id} className="flex items-center rounded-full border py-0.5 pl-3 text-base">
                    <span className="text-muted-foreground mr-1 text-sm">{i + 1}</span>
                    {candidateName(c)}
                    <form action={actions.moveCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="role_id" value={role.id} />
                      <input type="hidden" name="delta" value="-1" />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 md:size-9"
                        aria-label="앞으로"
                        disabled={i === 0}
                      >
                        <ArrowUp />
                      </Button>
                    </form>
                    <form action={actions.moveCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="role_id" value={role.id} />
                      <input type="hidden" name="delta" value="1" />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 md:size-9"
                        aria-label="뒤로"
                        disabled={i === list.length - 1}
                      >
                        <ArrowDown />
                      </Button>
                    </form>
                    <form action={actions.endCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <Button variant="ghost" size="icon" className="size-11 md:size-9" aria-label="빼기">
                        <X />
                      </Button>
                    </form>
                  </li>
                ))}
                {list.length === 0 && <li className="text-muted-foreground text-base">후보가 없어요.</li>}
              </ol>
              <CandidatePicker
                roleId={role.id}
                options={options.filter(
                  (o) => !list.some((c) => (o.kind === 'person' ? c.person_id : c.unit_id) === o.id),
                )}
              />
            </section>
          )
        })}
      </div>
    </main>
  )
}
