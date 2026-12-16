import { createFileRoute, Outlet } from '@tanstack/react-router'

import { AppLink } from '@/shared/ui/app-link'
import { PageHeader } from '@/shared/ui/page-header'

export const Route = createFileRoute('/_app/people')({
  component: PeopleLayout,
})

function PeopleLayout() {
  return (
    <main className="mx-auto w-full max-w-4xl pb-10">
      <PageHeader
        title="사람·팀"
        actions={
          <nav className="flex gap-2">
            <AppLink href="/people" className="flex h-11 items-center rounded-full border px-4 text-base">
              사람
            </AppLink>
            <AppLink href="/people/units" className="flex h-11 items-center rounded-full border px-4 text-base">
              팀·부서
            </AppLink>
          </nav>
        }
      />
      <div className="px-4 lg:px-8">
        <Outlet />
      </div>
    </main>
  )
}
