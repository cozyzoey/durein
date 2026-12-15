import type { Metadata } from 'next'

import { savePerson } from '@/features/people-manage/api/actions'
import { ActionForm } from '@/features/people-manage/ui/action-form'
import { createClient } from '@/shared/lib/supabase/server'
import { Badge } from '@/shared/ui/badge'
import { Input } from '@/shared/ui/input'

export const metadata: Metadata = { title: '사람' }

export default async function PeoplePage({ searchParams }: PageProps<'/people'>) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.trim() : ''
  const supabase = await createClient()
  let request = supabase.from('people').select('id, name, title, active').order('name').limit(500)
  if (query) request = request.ilike('name', `%${query.replace(/[%_]/g, '')}%`)
  const { data: people } = await request
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-lg font-bold">사람 추가</h2>
        <ActionForm action={savePerson} submit="추가">
          <Input name="name" placeholder="이름" className="h-11 w-40 text-base" required aria-label="이름" />
          <Input name="title" placeholder="직분 (집사, 권사…)" className="h-11 w-48 text-base" aria-label="직분" />
        </ActionForm>
      </section>
      <form className="flex gap-2">
        <Input name="q" defaultValue={query} placeholder="이름 찾기" className="h-11 text-base" aria-label="이름 찾기" />
      </form>
      <ul className="flex flex-col">
        {(people ?? []).map((person) => (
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
