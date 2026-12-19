import type { ReactNode } from 'react'

import { useMyName } from '@/entities/viewer/model/use-my-name'
import { PageHeader } from '@/shared/ui/page-header'
import { DutyGrid, type DutyGridProps } from '@/widgets/duty-grid/ui/duty-grid'

export function DutyViews({ title, actions, ...props }: DutyGridProps & { title: string; actions: ReactNode }) {
  const { name } = useMyName()
  return (
    <>
      <PageHeader title={title} actions={actions} className="flex-nowrap gap-x-1 md:gap-x-2" />
      <div className="enter flex min-h-0 flex-1 flex-col overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] md:border-y">
        <DutyGrid {...props} canEdit={false} highlight={name} />
      </div>
    </>
  )
}
