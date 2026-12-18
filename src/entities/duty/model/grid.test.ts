import { describe, expect, it } from 'vitest'

import { shortRoleName } from './grid'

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
