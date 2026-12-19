import type { ReactNode } from 'react'

import { useMyName } from '@/entities/viewer/model/use-my-name'
import { PageHeader } from '@/shared/ui/page-header'
import { BoardTitle, DutyGrid, type DutyGridProps, useVisibleYear } from '@/widgets/duty-grid/ui/duty-grid'

export function DutyViews({ title, actions, ...props }: DutyGridProps & { title: string; actions: ReactNode }) {
  const { name } = useMyName()
  const [year, setYear] = useVisibleYear(props.columns, props.today)
  return (
    <>
      <PageHeader
        title={<BoardTitle title={title} year={year} />}
        actions={actions}
        className="max-w-none flex-nowrap gap-x-1 md:gap-x-2 md:px-6"
      />
      <div className="enter flex min-h-0 flex-1 flex-col overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] md:border-t">
        <DutyGrid {...props} canEdit={false} highlight={name} onYearChange={setYear} />
      </div>
    </>
  )
}
