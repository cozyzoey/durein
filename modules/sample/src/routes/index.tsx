import { formatDateTime } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { ActionForm } from '@durein/ui/action-form'
import { AppLink } from '@durein/ui/app-link'
import { Input } from '@durein/ui/input'
import { PageBody, PageHeader } from '@durein/ui/page-header'
import { Textarea } from '@durein/ui/textarea'
import { createFileRoute } from '@tanstack/react-router'

import { module } from '../../module'
import { addNote, listNotes } from '../api/notes'
import { TITLE_MAX } from '../model/note'

export const Route = createFileRoute('/_app/sample/')({
  loader: () => listNotes(),
  head: () => pageHead(module.name),
  component: NotesPage,
})

function NotesPage() {
  const notes = Route.useLoaderData()
  return (
    <main className="w-full pb-10">
      <PageHeader title={module.name} description="새 메뉴를 만들 때 복사하는 본보기예요." />
      <PageBody className="flex flex-col gap-6">
        <ActionForm action={addNote} submit="저장" className="max-w-lg flex-col items-stretch">
          <Input
            name="title"
            aria-label="제목"
            placeholder="제목"
            maxLength={TITLE_MAX}
            required
            className="h-11 text-base"
          />
          <Textarea name="body" aria-label="내용" placeholder="내용" className="text-base" />
        </ActionForm>
        {notes.length === 0 ? (
          <p className="text-muted-foreground text-base">아직 메모가 없어요.</p>
        ) : (
          <ul className="flex max-w-lg flex-col">
            {notes.map((note) => (
              <li key={note.id} className="border-b">
                <AppLink href={`/sample/${note.id}`} className="flex min-h-15 flex-col justify-center py-2">
                  <span className="text-base font-semibold">{note.title}</span>
                  <span className="text-muted-foreground text-base">{formatDateTime(note.created_at)}</span>
                </AppLink>
              </li>
            ))}
          </ul>
        )}
      </PageBody>
    </main>
  )
}
