import { useHydrated } from '@tanstack/react-router'
import { useState } from 'react'

import type { SaveState } from '@/shared/lib/use-row-saves'
import type { PickerOption } from '@durein/ui/entity-picker'
import { Input } from '@durein/ui/input'
import { PageBody, PageHeader } from '@durein/ui/page-header'

import type { Member } from '../model/member'
import { findMembers, firstOrder, keepOrder, type MemberSection, sectionOf } from '../model/member-order'
import { useMemberSaves } from '../model/use-member-saves'
import { MemberRow } from './member-row'

const SEARCH_FROM = 11

const SECTIONS: { key: MemberSection; title: string; moved: string }[] = [
  { key: 'waiting', title: '승인 대기', moved: '승인 대기로 바꿈' },
  { key: 'accounts', title: '계정', moved: '승인함' },
  { key: 'rejected', title: '거절됨', moved: '거절함' },
]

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
  const [searchable] = useState(members.length >= SEARCH_FROM)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Set<string> | null>(null)
  const [order, setOrder] = useState(() => firstOrder(members))
  const kept = keepOrder(order, members)
  if (kept !== order) setOrder(kept)

  const byId = new Map(members.map((member) => [member.id, member]))
  const [handled, setHandled] = useState<Record<string, { state: SaveState; at?: string }>>({})
  const settled = Object.entries(saves).filter(([id, state]) => state.step !== 'saving' && handled[id]?.state !== state)
  if (settled.length > 0) {
    const now = settled.map(([id, state]) => {
      const shownAt = state.step === 'saved' ? handled[id]?.at : byId.get(id)?.updated_at
      return [id, { state, at: state.savedAt ?? shownAt }]
    })
    setHandled({ ...handled, ...Object.fromEntries(now) })
  }

  const sections = SECTIONS.map(({ key, title }) => {
    const countIn = (section: MemberSection) => kept[key].filter((id) => sectionOf(byId.get(id)!) === section).length
    const moved = SECTIONS.filter((section) => section.key !== key && countIn(section.key) > 0)
    return {
      key,
      title,
      ids: kept[key].filter((id) => !found || found.has(id)),
      summary: [`${title} ${countIn(key)}명`, ...moved.map((to) => `${to.moved} ${countIn(to.key)}명`)].join(' · '),
    }
  })

  return (
    <main className="w-full pb-10 max-md:pb-24">
      <PageHeader
        title="계정과 권한"
        description={
          <span className="break-keep">
            승인하면 교인이 돼요. 교인은 보기만, 편집자는 섬김표와 사람·팀까지, 관리자는 계정까지 고칠 수 있어요. 교인이
            아니면 거절해 주세요. 나중에 다시 승인할 수 있어요.
          </span>
        }
        actions={
          searchable && (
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
          ({ key, title, ids, summary }) =>
            ids.length > 0 && (
              <section key={key} aria-label={title}>
                <div className="border-b pb-2">
                  <h2 className="truncate text-lg font-bold">{summary}</h2>
                  {found && <p className="text-base">찾은 계정 {ids.length}개</p>}
                </div>
                <ul>
                  {ids.map((id) => (
                    <MemberRow
                      key={id}
                      member={byId.get(id)!}
                      isSelf={id === viewerId}
                      section={key}
                      seenAt={handled[id]?.at ?? byId.get(id)!.updated_at}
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
