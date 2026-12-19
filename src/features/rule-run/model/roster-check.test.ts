import { describe, expect, it } from 'vitest'

import { findIssues } from './roster-check'

const cell = (value: string, person_ids: string[], unit_id: string | null = null) => ({
  role_id: 'r',
  date: '2027-01-03',
  value,
  person_ids,
  unit_id,
})

describe('findIssues', () => {
  it('finds removed and renamed refs and ignores cells without ids', () => {
    const pools = new Map([['r', [{ person: 'a' }, { unit: 'u' }]]])
    const names = { 'p:a': '새이름', 'u:u': '팀' }
    const issues = findIssues(
      [cell('옛이름', ['a']), cell('빠진사람', ['b']), cell('팀', [], 'u'), cell('글자', [])],
      pools,
      names,
    )
    expect(issues.removed).toEqual([{ roleId: 'r', date: '2027-01-03', value: '빠진사람' }])
    expect(issues.renamed).toEqual([
      { roleId: 'r', date: '2027-01-03', value: '옛이름', name: '새이름', ref: { person: 'a' } },
    ])
  })
})
