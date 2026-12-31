import { UserRoundCheck } from 'lucide-react'
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react'

import type { UnitMembership } from '@/entities/duty/model/grid'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { loadMyUnits } from '@/features/my-name/api/actions'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { cn } from '@durein/ui/lib/utils'
import { PageHeader } from '@durein/ui/page-header'
import { BoardTitle, DutyGrid, type DutyGridProps, useVisibleYear } from '@/widgets/duty-grid/ui/duty-grid'

export function DutyViews({ title, actions, ...props }: DutyGridProps & { title: string; actions: ReactNode }) {
  const { name } = useMyName()
  const [year, setYear] = useVisibleYear(props.columns, props.today)
  const [mineOnly, setMineOnly] = useState(false)
  const active = mineOnly && Boolean(name)
  const units = useMyUnits(name)
  return (
    <>
      <PageHeader
        title={<BoardTitle title={title} year={year} />}
        actions={
          <>
            {name ? (
              <MineButton active={active} onClick={() => setMineOnly(!active)} />
            ) : (
              <NameSheet trigger={<MineButton active={false} />} onSaved={() => setMineOnly(true)} />
            )}
            {actions}
          </>
        }
        className="max-w-none justify-end gap-x-1 min-[320px]:flex-nowrap md:gap-x-2 md:px-6 lg:px-6"
      />
      <div className="enter flex min-h-0 flex-1 flex-col overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] md:border-t">
        <DutyGrid {...props} canEdit={false} highlight={name} units={units} mineOnly={active} onYearChange={setYear} />
      </div>
    </>
  )
}

const NO_UNITS: UnitMembership[] = []

function useMyUnits(name: string) {
  const [loaded, setLoaded] = useState<{ name: string; units: UnitMembership[] } | null>(null)
  useEffect(() => {
    if (!name) return
    let live = true
    loadMyUnits({ data: { name } })
      .then((units) => live && setLoaded({ name, units }))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [name])
  return loaded && loaded.name === name ? loaded.units : NO_UNITS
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
