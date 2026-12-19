import { CalendarDays, HandHeart, LayoutGrid, type LucideIcon, Newspaper, Settings, Users } from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match: RegExp
  minRole?: 'editor' | 'admin'
  only?: 'mobile' | 'desktop'
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/b', label: '주보', icon: Newspaper, match: /^\/bulletins(\/|$)/ },
  { href: '/roster/serving', label: '섬김표', icon: CalendarDays, match: /^\/roster\/serving(\/|$)/ },
  { href: '/roster/volunteer', label: '봉사표', icon: HandHeart, match: /^\/roster\/volunteer(\/|$)/ },
  { href: '/more', label: '전체', icon: LayoutGrid, match: /^\/more$/, only: 'mobile' },
  { href: '/people', label: '사람·팀', icon: Users, match: /^\/people(\/|$)/, minRole: 'editor', only: 'desktop' },
  { href: '/settings', label: '설정', icon: Settings, match: /^\/settings(\/|$)/, minRole: 'admin', only: 'desktop' },
]

export function activeHref(items: { href: string; match: RegExp }[], pathname: string) {
  return items.findLast((item) => item.match.test(pathname))?.href
}

export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0'
