import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { savePerson } from '@/features/people-manage/api/actions'
import { pageHead } from '@/shared/lib/head'
import { ActionForm } from '@/shared/ui/action-form'
import { Badge } from '@/shared/ui/badge'
import { Input } from '@/shared/ui/input'

const loadPeople = createServerFn()
  .validator((q: string) => String(q))
  .handler(async ({ data: q }) => {
    const { supabase } = await guardPage('/people', 'editor')
    let request = supabase.from('people').select('id, name, title, active').order('name').limit(500)
    if (q) request = request.ilike('name', `%${q.replace(/[%_]/g, '')}%`)
    const { data } = await request
    return (data ?? []) as { id: string; name: string; title: string | null; active: boolean }[]
  })

export const Route = createFileRoute('/_app/people/')({
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' && search.q.trim() ? { q: search.q.trim().slice(0, 30) } : {},
  loaderDeps: ({ search }) => ({ q: search.q ?? '' }),
  loader: ({ deps }) => loadPeople({ data: deps.q }),
  head: () => pageHead('사람'),
  component: PeoplePage,
})

function PeoplePage() {
  const people = Route.useLoaderData()
  const { q = '' } = Route.useSearch()
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-bold">사람 추가</h2>
        <ActionForm action={savePerson} submit="추가">
          <Input name="name" placeholder="이름" className="h-11 w-40 text-base" required aria-label="이름" />
          <Input name="title" placeholder="직분 (집사, 권사…)" className="h-11 w-48 text-base" aria-label="직분" />
        </ActionForm>
      </section>
      <form key={q} className="flex gap-2" action="/people">
        <Input name="q" defaultValue={q} placeholder="이름 찾기" className="h-11 text-base" aria-label="이름 찾기" />
      </form>
      <ul className="flex flex-col">
        {people.map((person) => (
          <li key={person.id} className="border-b py-2">
            <ActionForm action={savePerson} submit="저장" className="flex-nowrap">
              <input type="hidden" name="id" value={person.id} />
              <Input name="name" defaultValue={person.name} className="h-11 min-w-0 flex-1 text-base" aria-label="이름" />
              <Input name="title" defaultValue={person.title ?? ''} placeholder="직분" className="h-11 w-28 text-base" aria-label="직분" />
              <select
                name="active"
                defaultValue={person.active ? 'on' : 'off'}
                className="h-11 rounded-md border bg-background px-2 text-base"
                aria-label="활동"
              >
                <option value="on">활동</option>
                <option value="off">쉼</option>
              </select>
            </ActionForm>
            {!person.active && <Badge variant="outline">쉼</Badge>}
          </li>
        ))}
      </ul>
    </div>
  )
}
