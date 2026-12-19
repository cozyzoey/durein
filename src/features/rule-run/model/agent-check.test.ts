import { describe, expect, it } from 'vitest'

import { type CheckContext, checkCells } from './agent-check'

const ctx: CheckContext = {
  roles: [
    { id: 'host', group: '낮예배', dayOffset: 0, candidates: ['가', '나'] },
    { id: 'prayer', group: '낮예배', dayOffset: 0, candidates: ['가', '다'] },
    { id: 'pmHost', group: '오후예배', dayOffset: 0, candidates: ['가'] },
    { id: 'friday', group: '금요심야', dayOffset: -2, candidates: ['나'] },
    { id: 'lead', group: '금요심야', dayOffset: -2, candidates: [] },
  ],
  dates: ['2027-01-03', '2027-01-10'],
  keep: new Set(['host|2027-01-10']),
  absences: [{ name: '나', from: '2027-01-01', to: '2027-01-01' }],
}

describe('checkCells', () => {
  it('keeps valid cells and skips kept or empty ones', () => {
    const { cells, issues } = checkCells(
      [
        { date: '2027-01-03', roleId: 'host', value: ' 가 ' },
        { date: '2027-01-03', roleId: 'pmHost', value: '가' },
        { date: '2027-01-10', roleId: 'host', value: '나' },
        { date: '2027-01-10', roleId: 'prayer', value: '' },
        { date: '2027-01-10', roleId: 'lead', value: '목사님' },
      ],
      ctx,
    )
    expect(cells.map((c) => `${c.roleId}|${c.value}`)).toEqual(['host|가', 'pmHost|가', 'lead|목사님'])
    expect(issues).toEqual([])
  })

  it('flags unknown cells, duplicates, outsiders, absences and double duty in one service', () => {
    const { cells, issues } = checkCells(
      [
        { date: '2027-01-17', roleId: 'host', value: '가' },
        { date: '2027-01-03', roleId: 'ghost', value: '가' },
        { date: '2027-01-03', roleId: 'host', value: '가' },
        { date: '2027-01-03', roleId: 'host', value: '나' },
        { date: '2027-01-03', roleId: 'prayer', value: '가' },
        { date: '2027-01-03', roleId: 'friday', value: '나' },
        { date: '2027-01-10', roleId: 'prayer', value: '라' },
      ],
      ctx,
    )
    expect(cells).toHaveLength(4)
    expect(issues.map((i) => i.message)).toEqual([
      '표에 없는 역할이나 날짜예요',
      '표에 없는 역할이나 날짜예요',
      '같은 칸을 두 번 채웠어요',
      '나은(는) 이날 부재예요',
      '라은(는) 담당자 목록에 없어요',
      '가이(가) 같은 예배에서 두 역할을 맡았어요',
      '가이(가) 같은 예배에서 두 역할을 맡았어요',
    ])
  })
})
