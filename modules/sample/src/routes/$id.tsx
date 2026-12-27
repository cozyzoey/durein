import { formatDateTime } from '@durein/platform/dates'
import { notify } from '@durein/platform/notify'
import { pageHead } from '@durein/platform/head'
import { Button } from '@durein/ui/button'
import { PageBody, PageHeader } from '@durein/ui/page-header'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useTransition } from 'react'

import { deleteNote, getNote } from '../api/notes'

export const Route = createFileRoute('/_app/sample/$id')({
  loader: ({ params }) => getNote({ data: params.id }),
  head: ({ loaderData }) => pageHead(loaderData?.note.title ?? '메모'),
  component: NotePage,
})

function NotePage() {
  const { note, canDelete } = Route.useLoaderData()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function remove() {
    startTransition(async () => {
      try {
        await deleteNote({ data: note.id })
        await router.navigate({ to: '/sample' })
        await router.invalidate()
      } catch {
        await notify('error', '메모를 지우지 못했어요.')
      }
    })
  }

  return (
    <main className="w-full pb-10">
      <PageHeader title={note.title} description={formatDateTime(note.created_at)} />
      <PageBody className="flex flex-col items-start gap-6">
        <p className="text-base whitespace-pre-wrap">{note.body || '내용이 없어요.'}</p>
        {canDelete && (
          <Button variant="outline" className="h-11 text-base" pending={pending} onClick={remove}>
            지우기
          </Button>
        )}
      </PageBody>
    </main>
  )
}
