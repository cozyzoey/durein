import { CalendarDays, HandHeart, Newspaper, ShieldCheck, Users } from 'lucide-react'

import type { Module } from '@durein/platform/module'
import type { EditFeature, Viewer } from '@durein/platform/viewer'

import { grantableModules } from './modules'

export type Feature = Pick<Module, 'id' | 'name' | 'icon' | 'roles'> & { note?: string }

const EDITABLE: (Feature & { id: EditFeature })[] = [
  { id: 'serving', name: '섬김표', icon: CalendarDays, roles: { editor: '편집자' } },
  { id: 'volunteer', name: '봉사표', icon: HandHeart, roles: { editor: '편집자' } },
  { id: 'people', name: '사람·팀', icon: Users, roles: { editor: '편집자' } },
  {
    id: 'bulletin',
    name: '주보',
    icon: Newspaper,
    roles: { editor: '편집자' },
    note: '공개 전이라 계정과 권한 관리자만 열 수 있어요.',
  },
]

const ACCOUNTS: Feature = {
  id: 'accounts',
  name: '계정과 권한',
  icon: ShieldCheck,
  roles: { admin: '관리자' },
  note: '받은 의견도 함께 봐요.',
}

export const BASE_FEATURES: Feature[] = [...EDITABLE, ACCOUNTS]

export const FEATURES: Feature[] = [...EDITABLE, ...grantableModules(), ACCOUNTS]

export function isAdminRole(feature: Pick<Feature, 'id'>, role: string) {
  return feature.id === ACCOUNTS.id && role === 'admin'
}

export function describeRoles(moduleRoles: Viewer['moduleRoles'], features = FEATURES) {
  return features.flatMap(({ id, name, roles }) => {
    const mine = Object.keys(roles).filter((role) => moduleRoles[id]?.includes(role))
    return mine.length > 0 ? [`${name} ${mine.map((role) => roles[role]).join('·')}`] : []
  })
}
