import { expect, it } from 'vitest'

import { keepIds } from './keep-ids'

it('순서가 바뀌어도 처음 자리를 지키고, 새 줄은 맨 위에 넣고, 지워진 줄은 뺀다', () => {
  const order = ['a', 'b', 'c']
  expect(keepIds(order, ['c', 'a', 'b'])).toBe(order)
  expect(keepIds(order, ['c', 'new', 'a'])).toEqual(['new', 'a', 'c'])
})
