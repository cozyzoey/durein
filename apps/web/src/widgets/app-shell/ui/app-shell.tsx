import { LogIn, LogOut, MessageSquare, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'

import { ROLE_LABELS, type Viewer } from '@durein/platform/viewer'
import { FeedbackSheet } from '@/features/feedback/ui/feedback-sheet'
import { openModules } from '@/shared/config/modules'
import { NAV_ITEMS } from '@/shared/config/nav'
import { canSeeUnreleased } from '@durein/platform/release'
import { AppLink } from '@durein/ui/app-link'
import { Badge } from '@durein/ui/badge'

import { MobileNav } from './mobile-nav'
import { NavLinks, RAIL_ITEM } from './nav-links'

const ICON = 'size-6 shrink-0 lg:size-5'

function visibleItems(viewer: Viewer) {
  return NAV_ITEMS.filter(
    (item) =>
      (!item.unreleased || canSeeUnreleased(viewer)) &&
      (!item.minRole || (item.minRole === 'editor' ? viewer.isEditor : viewer.isAdmin)),
  ).map(({ icon: Icon, ...rest }) => ({ ...rest, icon: <Icon className={ICON} aria-hidden /> }))
}

function moduleItems(viewer: Viewer) {
  return openModules(viewer).map(({ id, name, icon: Icon }) => ({
    href: `/${id}`,
    label: name,
    match: new RegExp(`^/${id}(/|$)`),
    icon: <Icon className={ICON} aria-hidden />,
  }))
}

export function AppShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const items = visibleItems(viewer)
  const desktop = items.filter((item) => item.only !== 'mobile')
  const mobile = items.filter((item) => item.only !== 'desktop')
  return (
    <div className="bg-background flex min-h-dvh">
      <aside className="bg-sidebar sticky top-0 hidden h-dvh w-23 shrink-0 [scrollbar-width:none] flex-col items-center gap-1.5 overflow-y-auto border-r py-5 md:flex lg:w-62 lg:items-stretch lg:gap-1 lg:px-4 lg:py-7">
        <AppLink href="/" className="mb-4.5 text-lg font-extrabold tracking-tight lg:mb-6 lg:px-3 lg:text-2xl">
          두레인
        </AppLink>
        <nav className="flex flex-col items-center gap-1.5 lg:items-stretch lg:gap-1" aria-label="메뉴">
          <NavLinks items={[...desktop.filter((item) => !item.minRole), ...moduleItems(viewer)]} />
          {desktop.some((item) => item.minRole) && (
            <>
              <h2 className="text-muted-foreground mt-4 hidden px-3.5 pb-1 text-base font-bold lg:block">관리</h2>
              <hr className="my-2 w-10 lg:hidden" />
              <NavLinks items={desktop.filter((item) => item.minRole)} />
            </>
          )}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-1.5 pt-4 lg:items-stretch lg:gap-1 lg:border-t">
          <ViewerLinks viewer={viewer} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </div>
      <MobileNav items={mobile} />
    </div>
  )
}

function ViewerLinks({ viewer }: { viewer: Viewer }) {
  const feedback = (
    <FeedbackSheet
      trigger={
        <button type="button" className={RAIL_ITEM}>
          <MessageSquare className={ICON} aria-hidden />
          의견 보내기
        </button>
      }
    />
  )
  if (!viewer.userId) {
    return (
      <>
        {feedback}
        <AppLink href="/login" className={RAIL_ITEM}>
          <LogIn className={ICON} aria-hidden />
          로그인
        </AppLink>
      </>
    )
  }
  return (
    <>
      <AppLink href="/me" className={RAIL_ITEM}>
        <UserRound className={ICON} aria-hidden />
        <span className="min-w-0 truncate max-lg:hidden">{viewer.displayName || '내 정보'}</span>
        <span className="lg:hidden">내 정보</span>
        {viewer.role && (
          <Badge variant={viewer.role === 'pending' ? 'outline' : 'secondary'} className="ml-auto max-lg:hidden">
            {ROLE_LABELS[viewer.role]}
          </Badge>
        )}
      </AppLink>
      {feedback}
      <form action="/auth/signout" method="post" className="contents">
        <button type="submit" className={RAIL_ITEM}>
          <LogOut className={ICON} aria-hidden />
          로그아웃
        </button>
      </form>
    </>
  )
}
