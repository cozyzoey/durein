import { describe, expect, it } from 'vitest'

import { assignedColumns, buildColumns, shortRoleName } from './grid'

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
