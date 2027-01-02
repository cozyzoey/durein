import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMemo } from 'react'

import { loadAllRows } from '@/features/admin/api/load-all-rows'
import { groupMemberRoles, type Member } from '@/features/admin/model/member'
import { MemberList, type MembersView } from '@/features/admin/ui/member-list'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const loadMembers = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/settings/members', 'accounts')
  const [members, people, moduleRoles] = await Promise.all([
    loadAllRows<Member>((from, to) =>
      supabase.rpc('admin_list_members').order('created_at').order('id').range(from, to),
    ),
    supabase.from('people').select('id, name, title').eq('active', true).order('name'),
    loadAllRows<{ user_id: string; module: string; role: string }>((from, to) =>
      supabase
        .from('module_members')
        .select('user_id, module, role')
        .order('user_id')
        .order('module')
        .order('role')
        .range(from, to),
    ),
  ])
  if (!members || people.error || !moduleRoles) throw new Error('계정 목록을 불러오지 못했어요.')
  return {
    viewerId: viewer.userId,
    members,
    moduleRoles,
    people: (people.data as { id: string; name: string; title: string | null }[]).map((p) => ({
      key: p.id,
      name: p.name,
      hint: p.title ?? undefined,
    })),
  }
})

export const Route = createFileRoute('/_app/settings/members')({
  validateSearch: (search: Record<string, unknown>): { view?: 'people' } =>
    search.view === 'people' ? { view: 'people' } : {},
  loader: () => loadMembers(),
  head: () => pageHead('계정과 권한'),
  component: MembersPage,
})

function MembersPage() {
  const { moduleRoles, ...data } = Route.useLoaderData()
  const { view = 'features' } = Route.useSearch()
  const navigate = Route.useNavigate()
  const roles = useMemo(() => groupMemberRoles(moduleRoles), [moduleRoles])

  function changeView(next: MembersView) {
    void navigate({ search: next === 'people' ? { view: next } : {}, replace: true, resetScroll: false })
  }

  return <MemberList {...data} roles={roles} view={view} onViewChange={changeView} />
}
