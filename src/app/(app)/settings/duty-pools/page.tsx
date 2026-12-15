import { ArrowDown, ArrowUp, Star, X } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { listRoles } from '@/entities/duty/api/queries'
import { BOARD_IDS, BOARD_LABELS, isBoardId } from '@/entities/duty/model/types'
import { ActionForm } from '@/features/people-manage/ui/action-form'
import { addCandidate, endCandidate, moveCandidate, togglePrimary } from '@/features/pool-manage/api/actions'
import { seoulToday } from '@/shared/lib/dates'
import { createClient } from '@/shared/lib/supabase/server'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'

export const metadata: Metadata = { title: '후보 풀' }

type CandidateRow = {
  id: string
  role_id: string
  label: string | null
  position: number
  is_primary: boolean
  people: { name: string } | null
  units: { unit_names: { name: string; valid_from: string }[] } | null
}

function candidateName(c: CandidateRow) {
  if (c.people) return c.people.name
  if (c.units) return [...c.units.unit_names].sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]?.name ?? '?'
  return c.label ?? '?'
}

export default async function DutyPoolsPage({ searchParams }: PageProps<'/settings/duty-pools'>) {
  const { board: rawBoard } = await searchParams
  const board = isBoardId(rawBoard) ? rawBoard : 'serving'
  const today = seoulToday()
  const supabase = await createClient()
  const roles = await listRoles(supabase, board)
  const { data } = await supabase
    .from('duty_role_candidates')
    .select('id, role_id, label, position, is_primary, people(name), units(unit_names(name, valid_from))')
    .in('role_id', roles.map((r) => r.id))
    .lte('valid_from', today)
    .or(`valid_to.is.null,valid_to.gte.${today}`)
    .order('position')
  const candidates = (data ?? []) as unknown as CandidateRow[]

  return (
    <main className="mx-auto w-full max-w-4xl pb-10">
      <PageHeader
        title="섬김별 후보 풀"
        description="자동 배정은 이 안에서만 골라요. 빼면 지우지 않고 오늘 날짜로 끝내요."
        actions={BOARD_IDS.map((b) => (
          <Link
            key={b}
            href={`/settings/duty-pools?board=${b}`}
            className={cn(
              'flex h-11 items-center rounded-full border px-4 text-base',
              b === board && 'border-primary bg-primary text-primary-foreground',
            )}
          >
            {BOARD_LABELS[b]}
          </Link>
        ))}
      />
      <div className="flex flex-col gap-4 px-4 lg:px-8">
        {roles.map((role) => {
          const list = candidates.filter((c) => c.role_id === role.id)
          return (
            <section key={role.id} className="flex flex-col gap-3 rounded-lg border p-4">
              <h2 className="text-lg font-bold">
                <span className="text-muted-foreground">{role.group_name}</span> {role.name}
                {!role.scheduled && <span className="ml-2 text-base font-normal text-muted-foreground">(고정 섬김)</span>}
              </h2>
              <ol className="flex flex-wrap gap-2">
                {list.map((c, i) => (
                  <li key={c.id} className="flex items-center rounded-full border py-0.5 pl-3 text-base">
                    <span className="mr-1 text-sm text-muted-foreground">{i + 1}</span>
                    {candidateName(c)}
                    <form action={togglePrimary}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="value" value={String(!c.is_primary)} />
                      <Button variant="ghost" size="icon" className="size-9" aria-label="주담당" title="주담당">
                        <Star className={cn(c.is_primary && 'fill-amber-400 text-amber-500')} />
                      </Button>
                    </form>
                    <form action={moveCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="role_id" value={role.id} />
                      <input type="hidden" name="delta" value="-1" />
                      <Button variant="ghost" size="icon" className="size-9" aria-label="앞으로" disabled={i === 0}>
                        <ArrowUp />
                      </Button>
                    </form>
                    <form action={moveCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="role_id" value={role.id} />
                      <input type="hidden" name="delta" value="1" />
                      <Button variant="ghost" size="icon" className="size-9" aria-label="뒤로" disabled={i === list.length - 1}>
                        <ArrowDown />
                      </Button>
                    </form>
                    <form action={endCandidate}>
                      <input type="hidden" name="id" value={c.id} />
                      <Button variant="ghost" size="icon" className="size-9" aria-label="빼기">
                        <X />
                      </Button>
                    </form>
                  </li>
                ))}
                {list.length === 0 && <li className="text-base text-muted-foreground">후보가 없어요.</li>}
              </ol>
              <ActionForm action={addCandidate} submit="추가">
                <input type="hidden" name="role_id" value={role.id} />
                <Input name="name" placeholder="이름이나 팀·부서" className="h-11 w-56 text-base" aria-label="추가할 후보" />
                <label className="flex h-11 items-center gap-2 text-base">
                  <input type="checkbox" name="as" value="label" className="size-5" /> 사람이 아닌 글자로
                </label>
              </ActionForm>
            </section>
          )
        })}
      </div>
    </main>
  )
}
