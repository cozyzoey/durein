import { AppLink } from '@/shared/ui/app-link'
import type { ReactNode } from 'react'

import { ROLE_LABELS, type Viewer } from '@/entities/viewer/model/types'
import { FeedbackSheet } from '@/features/feedback/ui/feedback-sheet'
import { NAV_ITEMS } from '@/shared/config/nav'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'

import { MobileNav } from './mobile-nav'
import { NavLinks } from './nav-links'

function visibleItems(viewer: Viewer) {
  return NAV_ITEMS.filter(
    (item) => !item.minRole || (item.minRole === 'editor' ? viewer.isEditor : viewer.isAdmin),
  ).map(({ icon, ...rest }) => ({ ...rest, Icon: icon }))
}

export function AppShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const items = visibleItems(viewer).map(({ Icon, ...rest }) => ({ ...rest, icon: <Icon className="size-6 lg:size-5" aria-hidden /> }))
  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-sidebar shadow-[1px_0_0_var(--border)] lg:flex">
        <AppLink href="/bulletins" className="px-5 py-5 text-xl font-extrabold tracking-tight">
          두레인
        </AppLink>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          <NavLinks items={items} />
        </nav>
        <div className="flex flex-col gap-2 border-t p-4">
          <ViewerBox viewer={viewer} />
          <FeedbackSheet
            trigger={
              <Button variant="ghost" className="h-11 justify-start text-base">
                의견 보내기
              </Button>
            }
          />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">{children}</div>
      <MobileNav items={items} />
    </div>
  )
}

function ViewerBox({ viewer }: { viewer: Viewer }) {
  if (!viewer.userId) {
    return (
      <Button asChild variant="outline" className="h-11 text-base">
        <AppLink href="/login">로그인</AppLink>
      </Button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <AppLink href="/me" className="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-accent">
        <span className="truncate text-base font-semibold">{viewer.displayName || '이름을 정해 주세요'}</span>
        {viewer.role && <Badge variant={viewer.role === 'pending' ? 'outline' : 'secondary'}>{ROLE_LABELS[viewer.role]}</Badge>}
      </AppLink>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost" className="h-11 w-full justify-start text-base text-muted-foreground">
          로그아웃
        </Button>
      </form>
    </div>
  )
}
