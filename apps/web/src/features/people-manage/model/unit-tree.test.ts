import { describe, expect, it } from 'vitest'

import { unitTree } from './unit-tree'

describe('unitTree', () => {
  it('부서 아래에 팀을 두고, 팀 없는 부서와 상위 없는 팀도 보여 준다', () => {
    const units = [
      { id: 't1', kind: 'team', parent_id: 'd1' },
      { id: 'g1', kind: 'group', parent_id: null },
      { id: 't2', kind: 'team', parent_id: null },
      { id: 'd1', kind: 'department', parent_id: null },
      { id: 'd2', kind: 'department', parent_id: null },
      { id: 't3', kind: 'team', parent_id: 'd1' },
      { id: 't4', kind: 'team', parent_id: 'gone' },
    ]
    expect(unitTree(units).map(({ unit, depth }) => `${unit.id}:${depth}`)).toEqual([
      'd1:0',
      't1:1',
      't3:1',
      'd2:0',
      't2:0',
      't4:0',
      'g1:0',
    ])
  })
})
