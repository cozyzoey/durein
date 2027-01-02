import { UserRoundCheck } from 'lucide-react'
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react'

import type { UnitMembership } from '@/entities/duty/model/grid'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { loadMyUnits } from '@/features/my-name/api/actions'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { useViewer } from '@durein/platform/use-viewer'
import { Button } from '@durein/ui/button'
import { cn } from '@durein/ui/lib/utils'
import { PageHeader } from '@durein/ui/page-header'
import { BoardTitle, DutyGrid, type DutyGridProps, useVisibleYear } from '@/widgets/duty-grid/ui/duty-grid'

type DutyViewsProps = DutyGridProps & {
  title: string
  actions: ReactNode
  mineOnly: boolean
  onMineOnlyChange: (mineOnly: boolean) => void
}

export function DutyViews({ title, actions, mineOnly, onMineOnlyChange, ...props }: DutyViewsProps) {
  const { ready } = useViewer()
  const { name } = useMyName()
  const [year, setYear] = useVisibleYear(props.columns, props.today)
  const { units, failed, retry } = useMyUnits(name)
  const loading = mineOnly && (!ready || (Boolean(name) && !units && !failed))
  const active = mineOnly && (loading || Boolean(name))

  function toggle() {
    if (!active && failed) retry()
    onMineOnlyChange(!active)
  }

  return (
    <>
      <PageHeader
        title={<BoardTitle title={title} year={year} />}
        actions={
          <>
            {name || loading ? (
              <MineButton active={active} onClick={toggle} />
            ) : (
              <NameSheet trigger={<MineButton active={false} />} onSaved={() => onMineOnlyChange(true)} />
            )}
            {actions}
          </>
        }
        className="max-w-none justify-end gap-x-1 md:gap-x-2 md:px-6 lg:px-6"
      />
      <div
        aria-busy={loading}
        className={cn(
          'enter relative flex min-h-0 flex-1 flex-col overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] md:border-t',
          loading && 'invisible',
        )}
      >
        {loading && (
          <p
            role="status"
            className="enter text-muted-foreground visible absolute inset-x-0 top-10 text-center text-base [animation-delay:500ms]"
          >
            내 이름을 찾고 있어요.
          </p>
        )}
        {active && !loading && failed ? (
          <div role="alert" className="flex flex-col items-center gap-4 px-4 py-10 text-center text-base">
            <p>내 일정을 불러오지 못했어요.</p>
            <Button variant="outline" className="h-11 text-base" onClick={retry}>
              다시 시도
            </Button>
          </div>
        ) : (
          <DutyGrid
            {...props}
            canEdit={false}
            highlight={name}
            units={units ?? NO_UNITS}
            mineOnly={active}
            onYearChange={setYear}
          />
        )}
      </div>
    </>
  )
}

const NO_UNITS: UnitMembership[] = []

function useMyUnits(name: string) {
  const [loaded, setLoaded] = useState<{ name: string; units: UnitMembership[] | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!name) return
    let live = true
    loadMyUnits({ data: { name } })
      .then((units) => live && setLoaded({ name, units }))
      .catch(() => live && setLoaded({ name, units: null }))
    return () => {
      live = false
    }
  }, [name, attempt])

  function retry() {
    setLoaded(null)
    setAttempt((count) => count + 1)
  }

  const current = loaded?.name === name ? loaded : null
  return { units: current?.units, failed: current?.units === null, retry }
}

function MineButton({ active, ...props }: ComponentProps<'button'> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={cn(
        'press flex h-11 w-11 items-center justify-center gap-2 rounded-xl text-base font-semibold md:h-12 md:w-auto md:px-4 md:text-[17px]',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
      )}
    >
      <UserRoundCheck className="size-5.5" aria-hidden />
      <span className="max-md:sr-only">내 것만</span>
    </button>
  )
}
