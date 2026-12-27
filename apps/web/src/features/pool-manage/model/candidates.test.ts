import { describe, expect, it } from 'vitest'

import { reorderIds } from './candidates'

describe('reorderIds', () => {
  it('보낸 순서를 앞에 두고 화면에 없던 후보는 뒤에 그대로 둔다', () => {
    expect(reorderIds(['a', 'b', 'c', 'd'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b', 'd'])
  })

  it('이미 빠진 후보 id는 무시한다', () => {
    expect(reorderIds(['a', 'b'], ['x', 'b', 'a'])).toEqual(['b', 'a'])
  })
})
