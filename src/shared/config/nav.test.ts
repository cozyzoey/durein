import { describe, expect, it } from 'vitest'

import { activeHref, NAV_ITEMS } from './nav'

const desktop = NAV_ITEMS.filter((item) => item.only !== 'mobile')
const mobile = NAV_ITEMS.filter((item) => item.only !== 'desktop')

describe('activeHref', () => {
  it.each([
    ['/bulletins/2026-12-13', '/b'],
    ['/bulletins', '/bulletins'],
    ['/bulletins/new', '/bulletins'],
    ['/bulletins/templates', '/bulletins'],
    ['/bulletins/2026-12-13/history', '/bulletins'],
    ['/roster/serving', '/roster/serving'],
    ['/roster/serving/edit', '/roster/serving/edit'],
    ['/roster/serving/rules', '/roster/serving/edit'],
    ['/roster/volunteer/edit', '/roster/volunteer/edit'],
    ['/people/units', '/people'],
    ['/settings/duty-pools', '/settings'],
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
