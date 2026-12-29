import { addDays, shortDate } from '@durein/platform/dates'

import { cellKey, type DutyDate, type DutyRole, roleActiveOn } from './types'

export type BulletinRosterRow = { role: string; d1: string; p1: string; d2: string; p2: string }

const SERVING_ROWS = [
  { label: '오전예배 찬양인도', group: '낮예배', names: ['찬양'] },
  { label: '오후예배 찬양인도', group: '오후예배', names: ['찬양'] },
  { label: '금요심야 찬양인도', group: '금요심야', names: ['찬양'] },
  { label: '금요심야 기도인도', group: '금요심야', names: ['기도인도'] },
  { label: '오전예배사회/대표기도', group: '낮예배', names: ['사회', '기도'] },
  { label: '오후예배사회', group: '오후예배', names: ['사회'] },
  { label: '영유아부예배설교', group: '교회학교 설교', names: ['영유아부'] },
  { label: '초등부 예배설교', group: '교회학교 설교', names: ['초등부'] },
  { label: '중고등부예배설교', group: '교회학교 설교', names: ['중고등부'] },
]

export function bulletinRosterDates(role: Pick<DutyRole, 'bulletin_week_offset' | 'day_offset'>, bulletinDate: string) {
  const first = addDays(bulletinDate, role.bulletin_week_offset * 7)
  const second = addDays(first, 7)
  return [first, second] as const
}

function bulletinRows(roles: DutyRole[]) {
  if (roles[0]?.board_id !== 'serving') return roles.map((role) => ({ label: role.name, roles: [role] }))
  return SERVING_ROWS.map(({ label, group, names }) => ({
    label,
    roles: names.flatMap((name) => roles.filter((role) => role.group_name === group && role.name === name)),
  })).filter((row) => row.roles.length > 0)
}

export function buildBulletinRoster(
  roles: DutyRole[],
  values: Map<string, string>,
  dates: Pick<DutyDate, 'date' | 'label'>[],
  bulletinDate: string,
): BulletinRosterRow[] {
  const active = roles
    .filter((role) => role.scheduled && roleActiveOn(role, bulletinDate))
    .sort((a, b) => a.sort - b.sort)
  return bulletinRows(active).map((row) => {
    const [first] = row.roles
    const [c1, c2] = bulletinRosterDates(first, bulletinDate)
    function cell(date: string) {
      const day = addDays(date, first.day_offset)
      const people = row.roles.map((role) => values.get(cellKey(role.id, date))).filter(Boolean)
      return { day: shortDate(day), value: people.join(' / ') || (dates.find((d) => d.date === day)?.label ?? '') }
    }
    const [a, b] = [cell(c1), cell(c2)]
    return { role: row.label, d1: a.day, p1: a.value, d2: b.day, p2: b.value }
  })
}
