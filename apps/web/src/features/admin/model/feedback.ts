export const MAX_TAGS = 10
export const MAX_NOTE = 2000

export const OPEN_STATUSES = ['new', 'reviewing', 'planned']
export const CLOSED_STATUSES = ['done', 'hold']

export const STATUS_LABELS: Record<string, string> = {
  new: '새 의견',
  reviewing: '검토 중',
  planned: '개발 예정',
  done: '반영 완료',
  hold: '보류',
}

export type Feedback = {
  id: string
  content: string
  page_url: string | null
  status: string
  tags: string[]
  admin_note: string | null
  created_at: string
  user_id: string | null
}

export type FeedbackOrder = { open: string[]; closed: string[] }

export function isOpen({ status }: Pick<Feedback, 'status'>) {
  return OPEN_STATUSES.includes(status)
}

export function splitTags(value: string) {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function joinTags(tags: string[]) {
  return tags.join(', ')
}

export function orderFeedback(items: Feedback[]): FeedbackOrder {
  const newestFirst = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return {
    open: OPEN_STATUSES.flatMap((status) => newestFirst.filter((item) => item.status === status)).map(({ id }) => id),
    closed: newestFirst.filter((item) => !isOpen(item)).map(({ id }) => id),
  }
}

export function keepFeedbackOrder(order: FeedbackOrder, items: Feedback[]): FeedbackOrder {
  const placed = new Set([...order.open, ...order.closed])
  const present = new Set(items.map(({ id }) => id))
  const added = orderFeedback(items.filter(({ id }) => !placed.has(id)))
  const removed = [...placed].some((id) => !present.has(id))
  if (!removed && added.open.length + added.closed.length === 0) return order
  return {
    open: [...added.open, ...order.open.filter((id) => present.has(id))],
    closed: [...added.closed, ...order.closed.filter((id) => present.has(id))],
  }
}
