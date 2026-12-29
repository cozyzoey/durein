import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { guardPage } from '@durein/platform/viewer.server'
import type { AppRole } from '@durein/platform/viewer'
import { MemberName } from '@/features/admin/ui/member-name'
import { MemberRoleForm } from '@/features/admin/ui/member-role-form'
import { ModuleRoles } from '@/features/admin/ui/module-roles'
import { formatDateTime } from '@durein/platform/dates'
import { pageHead } from '@durein/platform/head'
import { PageBody, PageHeader } from '@durein/ui/page-header'

type Member = {
  id: string
  email: string
  display_name: string
  role: AppRole
  person_id: string | null
  created_at: string
  last_sign_in_at: string | null
}

const loadMembers = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/settings/members', 'admin')
  const [{ data }, { data: people }, { data: moduleRoles }] = await Promise.all([
    supabase.rpc('admin_list_members'),
    supabase.from('people').select('id, name, title').eq('active', true).order('name'),
    supabase.from('module_members').select('user_id, module, role'),
  ])
  return {
    viewerId: viewer.userId,
    members: (data ?? []) as Member[],
    moduleRoles: (moduleRoles ?? []) as { user_id: string; module: string; role: string }[],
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
  const { viewerId, members, moduleRoles, people } = Route.useLoaderData()
  return (
    <main className="w-full pb-10">
      <PageHeader title="계정과 권한" description="승인 대기 계정은 읽기만 할 수 있어요. 이름은 변경 이력에 남아요." />
      <PageBody>
        <ul className="flex max-w-3xl flex-col">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
              <div className="min-w-0">
                <MemberName
                  id={m.id}
                  email={m.email}
                  name={m.display_name}
                  linked={Boolean(m.person_id)}
                  people={people}
                />
                <div className="text-muted-foreground truncate text-base">
                  {m.email} · 가입 {formatDateTime(m.created_at)}
                </div>
              </div>
              <MemberRoleForm id={m.id} role={m.role} isSelf={m.id === viewerId} />
              <ModuleRoles
                userId={m.id}
                granted={moduleRoles.filter((r) => r.user_id === m.id).map((r) => `${r.module}:${r.role}`)}
              />
            </li>
          ))}
        </ul>
      </PageBody>
    </main>
  )
}
