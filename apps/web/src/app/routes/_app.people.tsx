import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'

import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'
import { PageBody, PageHeader } from '@durein/ui/page-header'

export const Route = createFileRoute('/_app/people')({
  component: PeopleLayout,
})

const TABS = [
  { href: '/people', label: '사람' },
  { href: '/people/units', label: '팀·부서' },
]

function PeopleLayout() {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, '') })
  return (
    <main className="flex h-dvh min-h-136 w-full flex-col max-md:-mb-[calc(5.5rem+env(safe-area-inset-bottom))] max-md:[&_:is(a,button,input,select,textarea)]:scroll-mb-28">
      <PageHeader
        title="사람·팀"
        actions={
          <nav className="bg-secondary flex gap-1 rounded-[14px] p-1" aria-label="사람·팀">
            {TABS.map((tab) => (
              <AppLink
                key={tab.href}
                href={tab.href}
                aria-current={pathname === tab.href ? 'page' : undefined}
                className={cn(
                  'press text-muted-foreground flex h-11 items-center rounded-[11px] px-5 text-base font-semibold whitespace-nowrap max-[15rem]:px-3',
                  pathname === tab.href && 'bg-background text-primary font-bold shadow-[0_1px_3px_rgb(31_28_25/0.12)]',
                )}
              >
                {tab.label}
              </AppLink>
            ))}
          </nav>
        }
      />
      <PageBody className="flex min-h-0 flex-1 flex-col">
        <Outlet />
      </PageBody>
    </main>
  )
}
