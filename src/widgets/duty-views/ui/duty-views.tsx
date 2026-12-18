import type { ReactNode } from 'react'

import { useMyName } from '@/entities/viewer/model/use-my-name'
import { DutyGrid, type DutyGridProps } from '@/widgets/duty-grid/ui/duty-grid'

export function DutyViews({ title, actions, ...props }: DutyGridProps & { title: string; actions: ReactNode }) {
  const { name } = useMyName()
  return (
    <>
      <header className="flex items-center gap-1 px-4 pt-5 pb-3 md:gap-2 md:px-8 md:pt-8 md:pb-5 lg:px-12">
        <h1 className="mr-auto text-[28px] font-extrabold tracking-tight whitespace-nowrap md:text-[34px] lg:text-[40px]">
          {title}
        </h1>
        {actions}
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:px-12">
        <div className="enter overflow-hidden max-md:-mb-[calc(7rem+env(safe-area-inset-bottom))] lg:rounded-[20px] lg:shadow-[0_0_0_1px_var(--color-border)]">
          <DutyGrid {...props} canEdit={false} highlight={name} />
        </div>
      </div>
    </>
  )
}
