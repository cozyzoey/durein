import { describe, expect, it } from 'vitest'

import { canSeeUnreleased } from './release'

describe('canSeeUnreleased', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])('관리자 %s, 로컬 개발 %s → %s', (isAdmin, isDev, visible) => {
    expect(canSeeUnreleased({ isAdmin }, isDev)).toBe(visible)
  })
})
