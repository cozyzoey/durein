import { describe, expect, it } from 'vitest'

import { canSeeUnreleased, isReleasedBoard } from './release'

describe('canSeeUnreleased', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])('관리자 %s, 로컬 개발 %s → %s', (isAdmin, isDev, visible) => {
    expect(canSeeUnreleased({ isAdmin }, isDev)).toBe(visible)
  })
})

describe('isReleasedBoard', () => {
  it('섬김표만 공개한다', () => {
    expect(isReleasedBoard('serving')).toBe(true)
    expect(isReleasedBoard('volunteer')).toBe(false)
  })
})
