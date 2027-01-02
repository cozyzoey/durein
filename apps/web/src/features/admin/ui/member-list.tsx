import { useHydrated } from '@tanstack/react-router'
import { useState } from 'react'

import type { Change, SaveState } from '@/shared/lib/use-row-saves'
import { ChoiceTabs } from '@durein/ui/choice-tabs'
import type { PickerOption } from '@durein/ui/entity-picker'
import { Input } from '@durein/ui/input'
import { PageBody, PageHeader } from '@durein/ui/page-header'

import { findNamesakes, type Member, type MemberRoles } from '../model/member'
import { findMembers, firstOrder, keepOrder, type MemberSection, sectionOf } from '../model/member-order'
import { useMemberSaves } from '../model/use-member-saves'
import { FeatureView } from './feature-view'
import { AccountRow, JoinRow } from './member-row'

const SEARCH_FROM = 11

const SECTIONS: { key: MemberSection; title: string; moved: string }[] = [
  { key: 'waiting', title: '승인 대기', moved: '승인 대기로 바꿈' },
  { key: 'accounts', title: '승인한 사람', moved: '승인함' },
  { key: 'rejected', title: '거절됨', moved: '거절함' },
]

export type MembersView = 'features' | 'people'

const VIEWS: { key: MembersView; label: string }[] = [
  { key: 'features', label: '기능별' },
  { key: 'people', label: '사람별' },
]

export function MemberList({
  members,
  viewerId,
  roles,
  people,
  view,
  onViewChange,
}: {
  members: Member[]
  viewerId: string | null
  roles: MemberRoles
  people: PickerOption[]
  view: MembersView
  onViewChange: (view: MembersView) => void
}) {
  const ready = useHydrated()
  const { saves, save, tapsLocked } = useMemberSaves(viewerId)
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

  const namesakes = findNamesakes(members)
  const [waiting, accounts, rejected] = SECTIONS.map(({ key, title }) => {
    const countIn = (section: MemberSection) => kept[key].filter((id) => sectionOf(byId.get(id)!) === section).length
    const moved = SECTIONS.filter((section) => section.key !== key && countIn(section.key) > 0)
    return {
      key,
      title,
      ids: kept[key].filter((id) => !found || found.has(id)),
      summary: [`${title} ${countIn(key)}명`, ...moved.map((to) => `${to.moved} ${countIn(to.key)}명`)].join(' · '),
    }
  })

  function search(term: string) {
    setQuery(term)
    setFound(findMembers(members, term))
    if (term.trim() && view !== 'people') onViewChange('people')
  }

  function changeView(next: MembersView) {
    if (next === 'features') search('')
    onViewChange(next)
  }

  function rowProps(id: string) {
    const member = byId.get(id)!
    return {
      member,
      seenAt: handled[id]?.at ?? member.updated_at,
      granted: roles.get(id) ?? {},
      people,
      state: saves[id],
      onSave: (change: Change) => save(id, change),
    }
  }

  function joinSection({ key, title, ids, summary }: typeof waiting, note?: string) {
    if (ids.length === 0) return null
    return (
      <section aria-label={title}>
        <SectionTitle summary={summary} found={found && ids.length} note={note} />
        <ul>
          {ids.map((id) => (
            <JoinRow key={id} section={key} {...rowProps(id)} />
          ))}
        </ul>
      </section>
    )
  }

  return (
    <main className="w-full pb-10 max-md:pb-24">
      <PageHeader
        title="계정과 권한"
        description={<span className="break-keep">기능마다 고치거나 맡을 일이 있는 사람만 추가해요.</span>}
        actions={
          searchable && (
            <Input
              type="search"
              value={query}
              onChange={(event) => search(event.target.value)}
              disabled={!ready}
              placeholder="이름, 이메일로 찾기"
              aria-label="이름, 이메일로 찾기"
              className="h-11 w-72 max-w-full text-base md:text-base"
            />
          )
        }
      />
      <PageBody className="flex flex-col gap-8">
        {joinSection(
          waiting,
          '교인이면 승인하고, 아니면 거절해 주세요. 승인하면 보기만 할 수 있고, 고칠 권한은 따로 줘요.',
        )}
        <div className="flex flex-col gap-2">
          <ChoiceTabs items={VIEWS} value={view} onChange={changeView} className="w-full md:max-w-sm" />
          {view === 'features' ? (
            <FeatureView
              members={members}
              roles={roles}
              viewerId={viewerId}
              saves={saves}
              save={save}
              tapsLocked={tapsLocked}
            />
          ) : (
            <div className="flex flex-col gap-8 pt-4">
              {accounts.ids.length > 0 && (
                <section aria-label={accounts.title}>
                  <SectionTitle summary={accounts.summary} found={found && accounts.ids.length} />
                  <ul>
                    {accounts.ids.map((id) => {
                      const { display_name: name, email } = byId.get(id)!
                      const hint = name && namesakes.has(name) ? email : undefined
                      return <AccountRow key={id} isSelf={id === viewerId} hint={hint} {...rowProps(id)} />
                    })}
                  </ul>
                </section>
              )}
              {joinSection(rejected)}
              {[waiting, accounts, rejected].every(({ ids }) => ids.length === 0) && (
                <p role="status" className="text-muted-foreground py-8 text-base">
                  찾는 계정이 없어요.
                </p>
              )}
            </div>
          )}
        </div>
      </PageBody>
    </main>
  )
}

function SectionTitle({ summary, found, note }: { summary: string; found: number | null; note?: string }) {
  return (
    <div className="border-b pb-2">
      <h2 className="truncate text-lg font-bold">{summary}</h2>
      {found !== null && <p className="text-base">찾은 계정 {found}개</p>}
      {note && <p className="text-muted-foreground text-base break-keep">{note}</p>}
    </div>
  )
}
