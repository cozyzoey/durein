import { describe, expect, it } from 'vitest'

import { assignedColumns, buildColumns, filterMine, isMineCell, shortRoleName } from './grid'
import { cellKey, type DutyRole } from './types'

describe('shortRoleName', () => {
  it('그룹 이름으로 시작하면 앞부분을 뺀다', () => {
    expect(shortRoleName({ group_name: '주일', name: '주일예배 안내' })).toBe('예배 안내')
    expect(shortRoleName({ group_name: '주일', name: '주일 예배 후 청소' })).toBe('예배 후 청소')
    expect(shortRoleName({ group_name: '토요일', name: '토요일 대청소' })).toBe('대청소')
  })

  it('그룹 이름으로 시작하지 않거나 남는 글자가 없으면 그대로 둔다', () => {
    expect(shortRoleName({ group_name: '주일', name: '2층 유아실 청소' })).toBe('2층 유아실 청소')
    expect(shortRoleName({ group_name: '특송', name: '특송' })).toBe('특송')
    expect(shortRoleName({ group_name: '', name: '찬양' })).toBe('찬양')
  })
})

describe('buildColumns', () => {
  it('섬김표는 성탄절과 12월 31일을 늘 넣고, 주일과 겹치면 주일 열에 이름만 붙인다', () => {
    const columns = buildColumns('2027-12-19', '2028-01-02', [], true)
    expect(columns.map((c) => [c.date, c.label, c.special])).toEqual([
      ['2027-12-19', null, false],
      ['2027-12-25', '성탄예배', true],
      ['2027-12-26', null, false],
      ['2027-12-31', '송구영신예배', true],
      ['2028-01-02', null, false],
    ])
    expect(buildColumns('2022-12-25', '2022-12-25', [], true)).toEqual([
      { date: '2022-12-25', status: 'draft', label: '성탄예배', special: false },
    ])
  })

  it('직접 붙인 이름과 빼기를 따르고, 봉사표에는 넣지 않는다', () => {
    const dates = [
      { board_id: 'serving', date: '2027-12-25', status: 'draft', label: '성탄절', skip: false },
      { board_id: 'serving', date: '2027-12-31', status: 'draft', label: null, skip: true },
    ] as Parameters<typeof buildColumns>[2]
    expect(buildColumns('2027-12-20', '2027-12-31', dates, true).map((c) => c.label)).toEqual(['성탄절', null])
    expect(buildColumns('2027-12-20', '2027-12-31', [], false).map((c) => c.date)).toEqual(['2027-12-26'])
  })
})

describe('assignedColumns', () => {
  const columns = buildColumns('2026-11-01', '2026-11-29', [])

  it('첫 배정 주부터 마지막 배정 주까지만 남긴다', () => {
    const kept = assignedColumns(columns, [
      { date: '2026-11-15', value: '가' },
      { date: '2026-11-08', value: '나' },
      { date: '2026-11-29', value: '' },
    ])
    expect(kept.map((c) => c.date)).toEqual(['2026-11-08', '2026-11-15'])
  })

  it('배정이 없으면 열을 보이지 않는다', () => {
    expect(assignedColumns(columns, [])).toEqual([])
  })
})

describe('filterMine', () => {
  const role = (id: string, group_name: string) => ({ id, group_name, name: id, day_offset: 0 }) as DutyRole
  const column = (date: string) => ({ date, status: 'published' as const, label: null, special: false })
  const groups = [
    { name: '1부', roles: [role('a', '1부'), role('b', '1부')], dayOffset: 0 },
    { name: '2부', roles: [role('c', '2부'), role('d', '2부')], dayOffset: 0 },
  ]
  const columns = [column('2026-12-06'), column('2026-12-13'), column('2026-12-20')]
  const values = new Map([
    [cellKey('a', '2026-12-06'), '김하나'],
    [cellKey('b', '2026-12-06'), '이둘'],
    [cellKey('d', '2026-12-13'), '이둘'],
    [cellKey('c', '2026-12-20'), '김하나, 박셋'],
  ])
  const by = (name: string) => (roleId: string, date: string) =>
    (values.get(cellKey(roleId, date)) ?? '').includes(name)

  it('내 이름이 있는 날짜만 남기고 예배 전체를 남긴다', () => {
    const result = filterMine(groups, columns, by('김하나'), true)
    expect(result.columns.map((c) => c.date)).toEqual(['2026-12-06', '2026-12-20'])
    expect(result.groups.map((g) => g.roles.map((r) => r.id))).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('예배 단위가 아니면 내 역할 행만 남긴다', () => {
    const result = filterMine(groups, columns, by('이둘'), false)
    expect(result.columns.map((c) => c.date)).toEqual(['2026-12-06', '2026-12-13'])
    expect(result.groups.map((g) => g.roles.map((r) => r.id))).toEqual([['b'], ['d']])
  })

  it('내 칸이 없으면 아무것도 남기지 않는다', () => {
    expect(filterMine(groups, columns, () => false, true)).toEqual({ groups: [], columns: [] })
  })
})

describe('isMineCell', () => {
  const units = [{ unit_id: 'team', valid_from: '2026-03-01', valid_to: '2026-11-30' }]

  it('이름이 들어 있으면 내 칸이다', () => {
    expect(isMineCell({ value: '김하나', unit_id: null }, '2026-12-06', '김하나', [])).toBe(true)
  })

  it('내가 속한 기간의 팀이나 부서 칸이면 내 칸이다', () => {
    expect(isMineCell({ value: '찬양팀', unit_id: 'team' }, '2026-06-07', '김하나', units)).toBe(true)
    expect(isMineCell({ value: '찬양팀', unit_id: 'team' }, '2026-12-06', '김하나', units)).toBe(false)
    expect(isMineCell({ value: '안내팀', unit_id: 'other' }, '2026-06-07', '김하나', units)).toBe(false)
    expect(isMineCell({ value: '', unit_id: null }, '2026-06-07', '', units)).toBe(false)
  })
})
