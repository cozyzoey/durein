import { describe, expect, it } from 'vitest'

import { buildBulletinRoster } from './bulletin-roster'
import { type BoardId, cellKey, type DutyRole } from './types'

function role(group_name: string, name: string, sort: number, rest: Partial<DutyRole> = {}): DutyRole {
  return {
    id: `${group_name}/${name}`,
    board_id: 'serving' as BoardId,
    name,
    group_name,
    day_offset: 0,
    bulletin_week_offset: 0,
    scheduled: true,
    sort,
    valid_from: null,
    valid_to: null,
    ...rest,
  }
}

const friday = { day_offset: -2, bulletin_week_offset: 1 }
const roles = [
  role('낮예배', '사회', 10, { bulletin_week_offset: 1 }),
  role('낮예배', '기도', 20, { bulletin_week_offset: 1 }),
  role('낮예배', '찬양', 40),
  role('낮예배', '드럼', 70),
  role('오후예배', '사회', 100, { bulletin_week_offset: 1 }),
  role('오후예배', '찬양', 110),
  role('금요심야', '찬양', 140, friday),
  role('금요심야', '기도인도', 150, friday),
  role('교회학교 설교', '영유아부', 180),
  role('교회학교 설교', '초등부', 190),
  role('교회학교 설교', '중고등부', 200),
]

describe('buildBulletinRoster', () => {
  it('섬김표는 주보에 싣는 아홉 줄만 주보 이름으로 만든다', () => {
    const rows = buildBulletinRoster(roles, new Map(), [], '2026-12-20')
    expect(rows.map((row) => row.role)).toEqual([
      '오전예배 찬양인도',
      '오후예배 찬양인도',
      '금요심야 찬양인도',
      '금요심야 기도인도',
      '오전예배사회/대표기도',
      '오후예배사회',
      '영유아부예배설교',
      '초등부 예배설교',
      '중고등부예배설교',
    ])
  })

  it('사회와 대표기도를 한 칸에 적고, 빈 칸에는 그날의 이름을 적는다', () => {
    const values = new Map([
      [cellKey('낮예배/사회', '2026-12-27'), '가'],
      [cellKey('낮예배/기도', '2026-12-27'), '나'],
      [cellKey('낮예배/사회', '2027-01-03'), '다'],
      [cellKey('금요심야/찬양', '2027-01-03'), '라'],
    ])
    const rows = buildBulletinRoster(roles, values, [{ date: '2026-12-25', label: '성탄절' }], '2026-12-20')
    expect(rows[4]).toEqual({ role: '오전예배사회/대표기도', d1: '12/27', p1: '가 / 나', d2: '1/3', p2: '다' })
    expect(rows[2]).toEqual({ role: '금요심야 찬양인도', d1: '12/25', p1: '성탄절', d2: '1/1', p2: '라' })
  })

  it('봉사표는 역할을 그대로 싣는다', () => {
    const rows = buildBulletinRoster([role('', '주일 특송', 1, { board_id: 'volunteer' })], new Map(), [], '2026-12-20')
    expect(rows.map((row) => row.role)).toEqual(['주일 특송'])
  })
})
