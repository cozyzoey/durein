import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { updateFeedback } from '@/features/admin/api/actions'
import { formatDateTime } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { useFormAction } from '@/shared/lib/use-form-action'
import { AppLink } from '@/shared/ui/app-link'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageBody, PageHeader } from '@/shared/ui/page-header'
import { Textarea } from '@/shared/ui/textarea'

const STATUS_LABELS: Record<string, string> = {
  new: '새 의견',
  reviewing: '검토 중',
  planned: '개발 예정',
  done: '반영 완료',
  hold: '보류',
}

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
  const save = useFormAction(updateFeedback)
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
              <form action={save} className="flex flex-col gap-2">
                <input type="hidden" name="id" value={item.id} />
                <div className="flex flex-wrap gap-2">
                  <select
                    name="status"
                    defaultValue={item.status}
                    className="bg-background h-11 rounded-md border px-2 text-base"
                    aria-label="상태"
                  >
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <Input
                    name="tags"
                    defaultValue={item.tags.join(', ')}
                    placeholder="태그 (쉼표로 구분)"
                    className="h-11 flex-1 text-base"
                    aria-label="태그"
                  />
                </div>
                <Textarea
                  name="admin_note"
                  defaultValue={item.admin_note ?? ''}
                  placeholder="관리자 메모"
                  className="text-base"
                  rows={2}
                />
                <Button type="submit" variant="outline" className="h-11 self-start text-base">
                  저장
                </Button>
              </form>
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
