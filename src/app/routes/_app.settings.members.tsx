import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@/entities/viewer/api/viewer.server'
import { type AppRole, ROLE_LABELS } from '@/entities/viewer/model/types'
import { setMemberRole } from '@/features/admin/api/actions'
import { formatDateTime } from '@/shared/lib/dates'
import { pageHead } from '@/shared/lib/head'
import { useFormAction } from '@/shared/lib/use-form-action'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'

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
  const { data } = await supabase.rpc('admin_list_members')
  return { viewerId: viewer.userId, members: (data ?? []) as Member[] }
})

export const Route = createFileRoute('/_app/settings/members')({
  loader: () => loadMembers(),
  head: () => pageHead('계정과 권한'),
  component: MembersPage,
})

function MembersPage() {
  const { viewerId, members } = Route.useLoaderData()
  const changeRole = useFormAction(setMemberRole)
  return (
    <main className="mx-auto w-full max-w-3xl pb-10">
      <PageHeader title="계정과 권한" description="승인 대기 계정은 읽기만 할 수 있어요." />
      <ul className="flex flex-col px-4 lg:px-8">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
            <div className="min-w-0">
              <div className="text-lg font-semibold">{m.display_name || '이름 미정'}</div>
              <div className="truncate text-base text-muted-foreground">
                {m.email} · 가입 {formatDateTime(m.created_at)}
              </div>
            </div>
            <form action={changeRole} className="flex gap-2">
              <input type="hidden" name="id" value={m.id} />
              <select
                name="role"
                defaultValue={m.role}
                className="h-11 rounded-md border bg-background px-2 text-base"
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
    </main>
  )
}
