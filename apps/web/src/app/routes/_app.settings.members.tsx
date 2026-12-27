import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { type AppRole, ROLE_LABELS } from '@/entities/viewer/model/types'
import { setMemberRole } from '@/features/admin/api/actions'
import { MemberName } from '@/features/admin/ui/member-name'
import { formatDateTime } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { useFormAction } from '@durein/ui/lib/use-form-action'
import { Button } from '@durein/ui/button'
import { PageBody, PageHeader } from '@durein/ui/page-header'

type Member = {
  id: string
  email: string
  display_name: string
  role: AppRole
  created_at: string
  last_sign_in_at: string | null
}

const loadMembers = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/settings/members', 'admin')
  const [{ data }, { data: people }] = await Promise.all([
    supabase.rpc('admin_list_members'),
    supabase.from('people').select('id, name, title').eq('active', true).order('name'),
  ])
  return {
    viewerId: viewer.userId,
    members: (data ?? []) as Member[],
    people: ((people ?? []) as { id: string; name: string; title: string | null }[]).map((p) => ({
      key: p.id,
      name: p.name,
      hint: p.title ?? undefined,
    })),
  }
})

export const Route = createFileRoute('/_app/settings/members')({
  loader: () => loadMembers(),
  head: () => pageHead('계정과 권한'),
  component: MembersPage,
})

function MembersPage() {
  const { viewerId, members, people } = Route.useLoaderData()
  const changeRole = useFormAction(setMemberRole)
  return (
    <main className="w-full pb-10">
      <PageHeader title="계정과 권한" description="승인 대기 계정은 읽기만 할 수 있어요. 이름은 변경 이력에 남아요." />
      <PageBody>
        <ul className="flex max-w-3xl flex-col">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
              <div className="min-w-0">
                <MemberName id={m.id} email={m.email} name={m.display_name} people={people} />
                <div className="text-muted-foreground truncate text-base">
                  {m.email} · 가입 {formatDateTime(m.created_at)}
                </div>
              </div>
              <form action={changeRole} className="flex gap-2">
                <input type="hidden" name="id" value={m.id} />
                <select
                  name="role"
                  defaultValue={m.role}
                  className="bg-background h-11 rounded-md border px-2 text-base"
                  aria-label="권한"
                  disabled={m.id === viewerId}
                >
                  {(['pending', 'editor', 'admin'] as AppRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline" className="h-11 text-base" disabled={m.id === viewerId}>
                  바꾸기
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </PageBody>
    </main>
  )
}
