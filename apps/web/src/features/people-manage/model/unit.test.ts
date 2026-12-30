import { expect, it } from 'vitest'

import { activeOn, currentName } from './unit'

const TODAY = '2026-12-30'

it('오늘 쓰는 이름을 고르고, 앞으로 쓸 이름뿐이면 가장 이른 이름을 고른다', () => {
  const names = [
    { name: '옛 이름', valid_from: '1900-01-01' },
    { name: '지금 이름', valid_from: '2026-01-01' },
    { name: '새해 이름', valid_from: '2027-01-01' },
  ]
  expect(currentName(names, TODAY)).toBe('지금 이름')
  expect(currentName([names[2]], TODAY)).toBe('새해 이름')
  expect(currentName([], TODAY)).toBe('이름 없음')
})

it('끝났거나 아직 시작하지 않은 소속은 지금 소속이 아니다', () => {
  expect(activeOn({ valid_from: '1900-01-01', valid_to: null }, TODAY)).toBe(true)
  expect(activeOn({ valid_from: '1900-01-01', valid_to: TODAY }, TODAY)).toBe(true)
  expect(activeOn({ valid_from: '1900-01-01', valid_to: '2026-12-29' }, TODAY)).toBe(false)
  expect(activeOn({ valid_from: '2026-12-31', valid_to: null }, TODAY)).toBe(false)
})
