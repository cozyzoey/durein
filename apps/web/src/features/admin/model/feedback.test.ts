import { expect, it } from 'vitest'

import { type Feedback, joinTags, keepFeedbackOrder, orderFeedback, splitTags } from './feedback'

function opinion(id: string, status: string, day: number): Feedback {
  const created_at = `2026-12-0${day}T00:00:00+00:00`
  return { id, status, created_at, content: id, page_url: null, tags: [], admin_note: null, user_id: null }
}

const ITEMS = [
  opinion('done', 'done', 9),
  opinion('planned', 'planned', 8),
  opinion('old', 'new', 1),
  opinion('reviewing', 'reviewing', 7),
  opinion('new', 'new', 2),
  opinion('hold', 'hold', 3),
]
const ORDER = { open: ['new', 'old', 'reviewing', 'planned'], closed: ['done', 'hold'] }

it('처리할 의견은 새 의견부터, 같은 상태에서는 최근 순으로 먼저 보인다', () => {
  expect(orderFeedback(ITEMS)).toEqual(ORDER)
})

it('상태를 바꿔도 자리를 지키고, 새로 온 의견은 맨 위에 넣고, 지워진 의견은 뺀다', () => {
  const changed = ITEMS.map((item) => (item.id === 'new' ? { ...item, status: 'done' } : item))
  expect(keepFeedbackOrder(ORDER, changed)).toBe(ORDER)
  const later = [...changed.filter((item) => item.id !== 'hold'), opinion('later', 'new', 9)]
  expect(keepFeedbackOrder(ORDER, later)).toEqual({ open: ['later', ...ORDER.open], closed: ['done'] })
})

it('태그는 쉼표로 나누고 빈 태그는 뺀다', () => {
  expect(splitTags(' 글자, ,단추,')).toEqual(['글자', '단추'])
  expect(joinTags(['글자', '단추'])).toBe('글자, 단추')
})
