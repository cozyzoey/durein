import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { type Feedback, STATUS_LABELS } from '@/features/admin/model/feedback'
import { FeedbackList } from '@/features/admin/ui/feedback-list'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const COLUMNS = 'id, content, page_url, status, tags, admin_note, created_at, user_id'
const PAGE_SIZE = 1000

const loadFeedback = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/settings/feedback', 'accounts')
  const items: Feedback[] = []
  let page: Feedback[]
  do {
    const { data, error } = await supabase
      .from('feedback')
      .select(COLUMNS)
      .order('created_at', { ascending: false })
      .order('id')
      .range(items.length, items.length + PAGE_SIZE - 1)
    if (error) throw new Error('의견을 불러오지 못했어요.')
    page = data
    items.push(...page)
  } while (page.length === PAGE_SIZE)
  return [...new Map(items.map((item) => [item.id, item])).values()]
})

export const Route = createFileRoute('/_app/settings/feedback')({
  validateSearch: (search: Record<string, unknown>): { status?: string } =>
    typeof search.status === 'string' && Object.hasOwn(STATUS_LABELS, search.status) ? { status: search.status } : {},
  loader: () => loadFeedback(),
  head: () => pageHead('받은 의견'),
  component: FeedbackPage,
})

function FeedbackPage() {
  const { status } = Route.useSearch()
  return <FeedbackList items={Route.useLoaderData()} status={status} />
}
