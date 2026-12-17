import {
  CalendarDays,
  HandHeart,
  History,
  LayoutGrid,
  type LucideIcon,
  Newspaper,
  Settings,
  Users,
} from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  match: string
  minRole?: 'editor' | 'admin'
  primary?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/b', label: '주보', icon: Newspaper, match: '/bulletins', primary: true },
  { href: '/roster/serving', label: '섬김표', icon: CalendarDays, match: '/roster/serving', primary: true },
  { href: '/roster/volunteer', label: '봉사표', icon: HandHeart, match: '/roster/volunteer', primary: true },
  { href: '/more', label: '전체', icon: LayoutGrid, match: '/more', primary: true },
  { href: '/roster/serving/history', label: '섬김표 이력', icon: History, match: '/roster/serving/history', minRole: 'editor' },
  { href: '/roster/volunteer/history', label: '봉사표 이력', icon: History, match: '/roster/volunteer/history', minRole: 'editor' },
  { href: '/people', label: '사람·팀', icon: Users, match: '/people', minRole: 'editor' },
  { href: '/settings', label: '설정', icon: Settings, match: '/settings', minRole: 'editor' },
]

export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0'
