import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@durein/platform/viewer.server'
import { STATUS_LABELS } from '@/features/admin/model/feedback-status'
import { FeedbackForm } from '@/features/admin/ui/feedback-form'
import { formatDateTime } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { AppLink } from '@durein/ui/app-link'
import { Badge } from '@durein/ui/badge'
import { PageBody, PageHeader } from '@durein/ui/page-header'

type Feedback = {
  id: string
  content: string
  page_url: string | null
  user_agent: string | null
  status: string
  tags: string[]
  admin_note: string | null
  created_at: string
  user_id: string | null
}

const loadFeedback = createServerFn()
  .validator((status: string) => String(status))
  .handler(async ({ data: status }) => {
    const { supabase } = await guardPage('/settings/feedback', 'admin')
    let request = supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(200)
    if (STATUS_LABELS[status]) request = request.eq('status', status)
    const { data } = await request
    return (data ?? []) as Feedback[]
  })

export const Route = createFileRoute('/_app/settings/feedback')({
  validateSearch: (search: Record<string, unknown>): { status?: string } =>
    typeof search.status === 'string' && STATUS_LABELS[search.status] ? { status: search.status } : {},
  loaderDeps: ({ search }) => ({ status: search.status ?? '' }),
  loader: ({ deps }) => loadFeedback({ data: deps.status }),
  head: () => pageHead('받은 의견'),
  component: FeedbackPage,
})

function FeedbackPage() {
  const items = Route.useLoaderData()
  return (
    <main className="w-full pb-10">
      <PageHeader title="받은 의견" />
      <PageBody className="flex max-w-3xl flex-col">
        <div className="flex flex-wrap gap-2 pb-4">
          <AppLink href="/settings/feedback" className="flex h-11 items-center rounded-full border px-4 text-base">
            전체
          </AppLink>
          {Object.entries(STATUS_LABELS).map(([key, label]) => (
            <AppLink
              key={key}
              href={`/settings/feedback?status=${key}`}
              className="flex h-11 items-center rounded-full border px-4 text-base"
            >
              {label}
            </AppLink>
          ))}
        </div>
        <ul className="flex flex-col gap-4">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 rounded-lg border p-4">
              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-base">
                <Badge variant={item.status === 'new' ? 'default' : 'secondary'}>{STATUS_LABELS[item.status]}</Badge>
                {formatDateTime(item.created_at)} · {item.page_url ?? '-'} · {item.user_id ? '로그인 사용자' : '익명'}
              </div>
              <p className="text-base whitespace-pre-wrap">{item.content}</p>
              <FeedbackForm id={item.id} status={item.status} tags={item.tags} note={item.admin_note} />
            </li>
          ))}
          {items.length === 0 && (
            <li className="text-muted-foreground py-10 text-center text-base">받은 의견이 없어요.</li>
          )}
        </ul>
      </PageBody>
    </main>
  )
}
