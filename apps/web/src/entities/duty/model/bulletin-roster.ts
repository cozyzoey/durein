import { addDays, shortDate } from '@durein/platform/dates'

import { cellKey, type DutyRole, roleActiveOn } from './types'

export type BulletinRosterRow = { role: string; d1: string; p1: string; d2: string; p2: string }

export function bulletinRosterDates(role: Pick<DutyRole, 'bulletin_week_offset' | 'day_offset'>, bulletinDate: string) {
  const first = addDays(bulletinDate, role.bulletin_week_offset * 7)
  const second = addDays(first, 7)
  return [first, second] as const
}

export function buildBulletinRoster(
  roles: DutyRole[],
  values: Map<string, string>,
  bulletinDate: string,
): BulletinRosterRow[] {
  return roles
    .filter((role) => role.scheduled && roleActiveOn(role, bulletinDate))
    .sort((a, b) => a.sort - b.sort)
    .map((role) => {
      const [c1, c2] = bulletinRosterDates(role, bulletinDate)
      return {
        role: role.name,
        d1: shortDate(addDays(c1, role.day_offset)),
        p1: values.get(cellKey(role.id, c1)) ?? '',
        d2: shortDate(addDays(c2, role.day_offset)),
        p2: values.get(cellKey(role.id, c2)) ?? '',
      }
    })
}
