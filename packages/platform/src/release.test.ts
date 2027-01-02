import { describe, expect, it } from 'vitest'

import { canSeeBoard, canSeeUnreleased, isReleasedBoard } from './release'

describe('canSeeUnreleased', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
  ])('관리자 %s, 로컬 개발 %s → %s', (isAdmin, isDev, visible) => {
    expect(canSeeUnreleased({ isAdmin }, isDev)).toBe(visible)
  })
})

describe('canSeeBoard', () => {
  const pending = { isEditor: false, isAdmin: false }
  const editor = { isEditor: true, isAdmin: false }
  const admin = { isEditor: true, isAdmin: true }

  it.each([
    ['serving', pending, true],
    ['volunteer', pending, false],
    ['volunteer', editor, true],
    ['volunteer', admin, true],
    ['없는 표', editor, false],
  ])('%s, %o → %s', (board, viewer, visible) => {
    expect(canSeeBoard(board, viewer, false)).toBe(visible)
  })
})

describe('isReleasedBoard', () => {
  it('섬김표만 공개한다', () => {
    expect(isReleasedBoard('serving')).toBe(true)
    expect(isReleasedBoard('volunteer')).toBe(false)
  })
})
