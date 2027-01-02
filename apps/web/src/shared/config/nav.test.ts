import { describe, expect, it } from 'vitest'

import { ANONYMOUS } from '@durein/platform/viewer'

import { activeHref, NAV_ITEMS, visibleNavItems } from './nav'

const desktop = NAV_ITEMS.filter((item) => item.only !== 'mobile')
const mobile = NAV_ITEMS.filter((item) => item.only !== 'desktop')

describe('visibleNavItems', () => {
  it.each([
    ['비로그인', ANONYMOUS, ['섬김표', '봉사표', '전체']],
    ['승인 대기', { ...ANONYMOUS, userId: 'pending', role: 'pending' as const }, ['섬김표', '봉사표', '전체']],
    ['교인', { ...ANONYMOUS, userId: 'reader', role: 'reader' as const }, ['섬김표', '봉사표', '전체']],
    ['거절됨', { ...ANONYMOUS, userId: 'rejected', role: 'rejected' as const }, ['섬김표', '봉사표', '전체']],
    ['섬김표 편집자', { ...ANONYMOUS, moduleRoles: { serving: ['editor'] } }, ['섬김표', '봉사표', '전체']],
    [
      '사람·팀 편집자',
      { ...ANONYMOUS, moduleRoles: { people: ['editor'] } },
      ['섬김표', '봉사표', '전체', '사람·팀'],
    ],
    [
      '계정과 권한만 맡은 관리자',
      { ...ANONYMOUS, isAdmin: true },
      ['주보', '섬김표', '봉사표', '전체', '계정과 권한', '받은 의견'],
    ],
    [
      '관리자',
      { ...ANONYMOUS, isAdmin: true, moduleRoles: { people: ['editor'] } },
      ['주보', '섬김표', '봉사표', '전체', '사람·팀', '계정과 권한', '받은 의견'],
    ],
  ])('%s', (_, viewer, labels) => {
    expect(visibleNavItems(viewer, false).map((item) => item.label)).toEqual(labels)
  })
})

describe('activeHref', () => {
  it.each([
    ['/bulletins/2026-12-13', '/b'],
    ['/bulletins', '/b'],
    ['/bulletins/new', '/b'],
    ['/bulletins/templates', '/b'],
    ['/bulletins/2026-12-13/history', '/b'],
    ['/roster/serving', '/roster/serving'],
    ['/roster/serving/edit', '/roster/serving'],
    ['/roster/serving/rules', '/roster/serving'],
    ['/roster/volunteer/edit', '/roster/volunteer'],
    ['/people/units', '/people'],
    ['/settings/duty-pools', undefined],
    ['/settings/members', '/settings/members'],
    ['/settings/feedback', '/settings/feedback'],
    ['/me', undefined],
  ])('데스크톱 %s → %s', (path, href) => {
    expect(activeHref(desktop, path)).toBe(href)
  })

  it.each([
    ['/bulletins/2026-12-13', '/b'],
    ['/roster/serving/edit', '/roster/serving'],
    ['/more', '/more'],
  ])('모바일 %s → %s', (path, href) => {
    expect(activeHref(mobile, path)).toBe(href)
  })
})
