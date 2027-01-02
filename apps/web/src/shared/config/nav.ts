import {
  CalendarDays,
  HandHeart,
  LayoutGrid,
  type LucideIcon,
  MessagesSquare,
  Newspaper,
  ShieldCheck,
  Users,
} from 'lucide-react'

import { canSeeBoard, canSeeUnreleased } from '@durein/platform/release'
import type { Viewer } from '@durein/platform/viewer'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match: RegExp
  minRole?: 'editor' | 'admin'
  only?: 'mobile' | 'desktop'
  unreleased?: true
  board?: string
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/b', label: '주보', icon: Newspaper, match: /^\/bulletins(\/|$)/, unreleased: true },
  { href: '/roster/serving', label: '섬김표', icon: CalendarDays, match: /^\/roster\/serving(\/|$)/ },
  {
    href: '/roster/volunteer',
    label: '봉사표',
    icon: HandHeart,
    match: /^\/roster\/volunteer(\/|$)/,
    board: 'volunteer',
  },
  { href: '/more', label: '전체', icon: LayoutGrid, match: /^\/more$/, only: 'mobile' },
  { href: '/people', label: '사람·팀', icon: Users, match: /^\/people(\/|$)/, minRole: 'admin', only: 'desktop' },
  {
    href: '/settings/members',
    label: '계정과 권한',
    icon: ShieldCheck,
    match: /^\/settings\/members$/,
    minRole: 'admin',
    only: 'desktop',
  },
  {
    href: '/settings/feedback',
    label: '받은 의견',
    icon: MessagesSquare,
    match: /^\/settings\/feedback$/,
    minRole: 'admin',
    only: 'desktop',
  },
]

export function visibleNavItems(viewer: Viewer, isDev?: boolean) {
  return NAV_ITEMS.filter(
    (item) =>
      (!item.unreleased || canSeeUnreleased(viewer, isDev)) &&
      (!item.board || canSeeBoard(item.board, viewer, isDev)) &&
      (!item.minRole || (item.minRole === 'editor' ? viewer.isEditor : viewer.isAdmin)),
  )
}

export function activeHref(items: { href: string; match: RegExp }[], pathname: string) {
  return items.findLast((item) => item.match.test(pathname))?.href
}

export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0'
