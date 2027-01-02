import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import type { Member } from '@/features/admin/model/member'
import { MemberList } from '@/features/admin/ui/member-list'
import { pageHead } from '@durein/platform/head'
import { guardPage } from '@durein/platform/viewer.server'

const loadMembers = createServerFn().handler(async () => {
  const { supabase, viewer } = await guardPage('/settings/members', 'admin')
  const [members, profiles, people, moduleRoles] = await Promise.all([
    supabase.rpc('admin_list_members'),
    supabase.from('profiles').select('id, display_name, role, person_id, updated_at'),
    supabase.from('people').select('id, name, title').eq('active', true).order('name'),
    supabase.from('module_members').select('user_id, module, role'),
  ])
  if (members.error || profiles.error || people.error || moduleRoles.error)
    throw new Error('계정 목록을 불러오지 못했어요.')
  const saved = new Map(profiles.data.map((profile) => [profile.id, profile]))
  return {
    viewerId: viewer.userId,
    members: (members.data as Pick<Member, 'id' | 'email' | 'created_at'>[]).flatMap(({ id, email, created_at }) => {
      const profile = saved.get(id)
      return profile ? [{ ...profile, email, created_at } as Member] : []
    }),
    moduleRoles: moduleRoles.data as { user_id: string; module: string; role: string }[],
    people: (people.data as { id: string; name: string; title: string | null }[]).map((p) => ({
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
  return <MemberList {...Route.useLoaderData()} />
}
