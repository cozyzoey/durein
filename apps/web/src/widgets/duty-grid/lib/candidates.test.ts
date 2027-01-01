import { describe, expect, it } from 'vitest'

import { listCandidates } from './candidates'

const pool = [
  { name: '하늘', hint: '팀', unit_id: 'team' },
  { name: '하늘', hint: '이름만' },
  { name: '나영희', hint: '집사', person_ids: ['a'] },
  { name: '나영희', hint: '집사', person_ids: ['b'] },
  { name: '김하나', hint: '직분 없음', person_ids: ['c'] },
]

describe('담당자 후보', () => {
  it('이름이 같은 후보는 합치지 않고 구별해 보여 주며, 하나뿐인 이름에는 아무것도 붙이지 않는다', () => {
    const labels = listCandidates(pool, ['김하나', '박두리']).map(({ label }) => label)
    expect(labels).toEqual(['하늘(팀)', '하늘(이름만)', '나영희(집사 1)', '나영희(집사 2)', '김하나', '박두리'])
  })

  it('지금 담당자만 빼고 이름이 같은 다른 후보는 남긴다', () => {
    const labels = listCandidates(pool, [], { value: '하늘', person_ids: [], unit_id: 'team' }).map((c) => c.label)
    expect(labels).not.toContain('하늘(팀)')
    expect(labels).toContain('하늘(이름만)')
  })
})
