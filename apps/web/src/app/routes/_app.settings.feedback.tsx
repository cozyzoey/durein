import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { CLOSED_STATUSES, type Feedback, OPEN_STATUSES, STATUS_LABELS } from '@/features/admin/model/feedback'
import { FeedbackList } from '@/features/admin/ui/feedback-list'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const COLUMNS = 'id, content, page_url, status, tags, admin_note, created_at, user_id'
const CLOSED_LIMIT = 200

const loadFeedback = createServerFn().handler(async () => {
  const { supabase } = await guardPage('/settings/feedback', 'admin')
  const newestFirst = { ascending: false }
  const [open, closed] = await Promise.all([
    supabase.from('feedback').select(COLUMNS).in('status', OPEN_STATUSES).order('created_at', newestFirst),
    supabase
      .from('feedback')
      .select(COLUMNS)
      .in('status', CLOSED_STATUSES)
      .order('created_at', newestFirst)
      .limit(CLOSED_LIMIT + 1),
  ])
  if (open.error || closed.error) throw new Error('의견을 불러오지 못했어요.')
  return {
    items: [...open.data, ...closed.data.slice(0, CLOSED_LIMIT)] as Feedback[],
    closedLimit: closed.data.length > CLOSED_LIMIT ? CLOSED_LIMIT : null,
  }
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
  return <FeedbackList {...Route.useLoaderData()} status={status} />
}
