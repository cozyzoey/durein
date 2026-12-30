import { useHydrated } from '@tanstack/react-router'
import { useState } from 'react'

import type { PickerOption } from '@durein/ui/entity-picker'
import { Input } from '@durein/ui/input'
import { PageBody, PageHeader } from '@durein/ui/page-header'

import type { Member } from '../model/member'
import { findMembers, firstOrder, keepOrder } from '../model/member-order'
import { useMemberSaves } from '../model/use-member-saves'
import { MemberRow } from './member-row'

const SEARCH_FROM = 11

export function MemberList({
  members,
  viewerId,
  moduleRoles,
  people,
}: {
  members: Member[]
  viewerId: string | null
  moduleRoles: { user_id: string; module: string; role: string }[]
  people: PickerOption[]
}) {
  const ready = useHydrated()
  const { saves, save } = useMemberSaves(viewerId)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Set<string> | null>(null)
  const [order, setOrder] = useState(() => firstOrder(members))
  const kept = keepOrder(order, members)
  if (kept !== order) setOrder(kept)

  const byId = new Map(members.map((member) => [member.id, member]))
  const sections = [
    { title: '승인 대기', waiting: true, ids: kept.waiting, moved: '승인함' },
    { title: '계정', waiting: false, ids: kept.accounts, moved: '승인 대기로 바꿈' },
  ].map((section) => {
    const count = section.ids.filter((id) => (byId.get(id)?.role === 'pending') === section.waiting).length
    return {
      ...section,
      ids: section.ids.filter((id) => !found || found.has(id)),
      count,
      movedCount: section.ids.length - count,
    }
  })

  return (
    <main className="w-full pb-10 max-md:pb-24">
      <PageHeader
        title="계정과 권한"
        description={
          <span className="break-keep">
            승인 대기는 보기만, 편집자는 섬김표와 사람·팀까지, 관리자는 계정까지 고칠 수 있어요. 누르면 바로 저장돼요.
          </span>
        }
        actions={
          (members.length >= SEARCH_FROM || query) && (
            <Input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setFound(findMembers(members, event.target.value))
              }}
              disabled={!ready}
              placeholder="이름, 이메일로 찾기"
              aria-label="이름, 이메일로 찾기"
              className="h-11 w-72 max-w-full text-base md:text-base"
            />
          )
        }
      />
      <PageBody className="flex flex-col gap-8">
        {sections.map(
          ({ title, waiting, ids, count, moved, movedCount }) =>
            ids.length > 0 && (
              <section key={title} aria-label={title}>
                <h2 className="border-b pb-2 text-lg font-bold">
                  {title} {count}명{movedCount > 0 && ` · ${moved} ${movedCount}명`}
                  {found && ` · 찾은 계정 ${ids.length}개`}
                </h2>
                <ul>
                  {ids.map((id) => (
                    <MemberRow
                      key={id}
                      member={byId.get(id)!}
                      isSelf={id === viewerId}
                      waiting={waiting}
                      granted={moduleRoles.filter((r) => r.user_id === id).map((r) => `${r.module}:${r.role}`)}
                      people={people}
                      state={saves[id]}
                      onSave={(change) => save(id, change)}
                    />
                  ))}
                </ul>
              </section>
            ),
        )}
        {sections.every(({ ids }) => ids.length === 0) && (
          <p role="status" className="text-muted-foreground py-8 text-base">
            찾는 계정이 없어요.
          </p>
        )}
      </PageBody>
    </main>
  )
}
