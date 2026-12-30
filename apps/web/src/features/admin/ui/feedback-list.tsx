import { useHydrated } from '@tanstack/react-router'
import { useState } from 'react'

import { useRowSaves } from '@/shared/lib/use-row-saves'
import { AppLink } from '@durein/ui/app-link'
import { cn } from '@durein/ui/lib/utils'
import { PageBody, PageHeader } from '@durein/ui/page-header'

import { type Feedback, isOpen, keepFeedbackOrder, orderFeedback, STATUS_LABELS } from '../model/feedback'
import { FeedbackRow } from './feedback-row'

function startFilter(items: Feedback[], status?: string) {
  return { status, ids: new Set(items.filter((item) => item.status === status).map(({ id }) => id)) }
}

export function FeedbackList({
  items,
  closedLimit,
  status,
}: {
  items: Feedback[]
  closedLimit: number | null
  status?: string
}) {
  const ready = useHydrated()
  const { saves, save } = useRowSaves({ latestNoticeOnly: true })
  const [order, setOrder] = useState(() => orderFeedback(items))
  const [filter, setFilter] = useState(() => startFilter(items, status))
  const kept = keepFeedbackOrder(order, items)
  if (kept !== order) setOrder(kept)
  if (filter.status !== status) {
    setFilter(startFilter(items, status))
    setOrder(orderFeedback(items))
  }

  const byId = new Map(items.map((item) => [item.id, item]))
  const sections = [
    { title: '처리할 의견', open: true, ids: kept.open, moved: '처리함' },
    { title: '처리한 의견', open: false, ids: kept.closed, moved: '다시 처리할 것' },
  ].map((section) => {
    const count = section.ids.filter((id) => isOpen(byId.get(id)!) === section.open).length
    return {
      ...section,
      count,
      movedCount: section.ids.length - count,
      ids: section.ids.filter((id) => !status || filter.ids.has(id) || byId.get(id)!.status === status),
    }
  })
  const filters = [
    { status: undefined, label: '전체', count: items.length },
    ...Object.entries(STATUS_LABELS).map(([key, label]) => ({
      status: key,
      label,
      count: items.filter((item) => item.status === key).length,
    })),
  ]

  return (
    <main className="w-full pb-10">
      <PageHeader
        title="받은 의견"
        description={<span className="break-keep">상태는 누르면, 메모와 태그는 칸 밖을 누르면 저장돼요.</span>}
      />
      <PageBody>
        <nav aria-label="상태로 골라 보기" className="flex flex-wrap gap-2 pb-6">
          {filters.map(({ status: key, label, count }) => (
            <AppLink
              key={label}
              href={key ? `/settings/feedback?status=${key}` : '/settings/feedback'}
              aria-current={key === status ? 'page' : undefined}
              className={cn(
                'press flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-base',
                key === status && 'border-primary bg-highlight text-highlight-foreground font-bold',
              )}
            >
              {label}
              <span className={cn(key !== status && 'text-muted-foreground')}>{count}</span>
            </AppLink>
          ))}
        </nav>
        <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-8">
          {sections.map(
            ({ title, open, ids, count, moved, movedCount }) =>
              ids.length > 0 && (
                <section key={title} aria-label={title}>
                  <h2 className="border-b pb-2 text-lg font-bold">
                    {status
                      ? `${STATUS_LABELS[status]} ${ids.length}개`
                      : `${title} ${count}개${movedCount > 0 ? ` · ${moved} ${movedCount}개` : ''}`}
                  </h2>
                  <ul>
                    {ids.map((id) => (
                      <FeedbackRow
                        key={id}
                        item={byId.get(id)!}
                        state={saves[id]}
                        onSave={(change) => save(id, change)}
                      />
                    ))}
                  </ul>
                  {!open && closedLimit !== null && (
                    <p className="text-muted-foreground pt-3 text-base">처리한 의견은 최근 {closedLimit}개만 보여요.</p>
                  )}
                </section>
              ),
          )}
          {sections.every(({ ids }) => ids.length === 0) && (
            <p role="status" className="text-muted-foreground py-8 text-base">
              {status ? `${STATUS_LABELS[status]} 상태인 의견이 없어요.` : '받은 의견이 없어요.'}
            </p>
          )}
        </fieldset>
      </PageBody>
    </main>
  )
}
