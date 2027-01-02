import { useHydrated } from '@tanstack/react-router'
import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'

import { type Feature, FEATURES, isAdminRole } from '@/shared/config/features'
import type { Change, SaveState } from '@/shared/lib/use-row-saves'
import { Button } from '@durein/ui/button'
import { Input } from '@durein/ui/input'
import { cn } from '@durein/ui/lib/utils'

import { findNamesakes, type Member, memberLabel, type MemberRoles } from '../model/member'
import { byName, findMembers } from '../model/member-order'
import { statusOf } from '../model/member-status'
import { roleChange } from '../model/role-change'
import { useTapBlock } from '../model/use-tap-block'
import { ConfirmButtons } from './confirm-buttons'

const SEARCH_FROM = 11
const SHOWN = 20

type Shared = {
  members: Member[]
  roles: MemberRoles
  namesakes: Set<string>
  viewerId: string | null
  saves: Record<string, SaveState>
  save: (id: string, change: Change) => Promise<boolean>
}

export function FeatureView({ members, tapsLocked, ...shared }: Omit<Shared, 'namesakes'> & { tapsLocked: boolean }) {
  const [picking, setPicking] = useState<string | null>(null)
  const approved = members.filter((member) => statusOf(member) === 'approved').sort(byName)
  const namesakes = findNamesakes(approved)

  return (
    <div className={cn(tapsLocked && 'pointer-events-none')}>
      {FEATURES.map((feature) => (
        <section
          key={feature.id}
          aria-label={feature.name}
          className="grid gap-x-8 gap-y-2 border-b py-4 lg:grid-cols-[16rem_minmax(0,1fr)]"
        >
          <div>
            <h2 className="flex min-h-11 items-center gap-2.5 text-lg font-bold">
              <feature.icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
              {feature.name}
            </h2>
            {feature.note && <p className="text-muted-foreground text-base break-keep">{feature.note}</p>}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            {Object.keys(feature.roles).map((role) => {
              const key = `${feature.id}:${role}`
              return (
                <RoleHolders
                  key={key}
                  {...shared}
                  feature={feature}
                  role={role}
                  members={approved}
                  namesakes={namesakes}
                  picking={picking === key}
                  onPicking={(open) => setPicking(open ? key : null)}
                />
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function RoleHolders({
  feature,
  role,
  members,
  roles,
  namesakes,
  viewerId,
  saves,
  save,
  picking,
  onPicking,
}: Shared & { feature: Feature; role: string; picking: boolean; onPicking: (open: boolean) => void }) {
  const ready = useHydrated()
  const area = useRef<HTMLDivElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const title = `${feature.name} ${feature.roles[role]}`
  const has = (member: Member) => roles.get(member.id)?.[feature.id]?.includes(role) ?? false
  const holders = members.filter(has)
  const others = members.filter((member) => !has(member))
  const isSaving = (id: string) => saves[id]?.step === 'saving'

  async function change(member: Member, on: boolean) {
    await save(member.id, { ...roleChange(member, feature, role, on), tap: true })
    setTimeout(() => {
      if (document.activeElement !== document.body) return
      const next = area.current?.querySelector<HTMLElement>('[data-picker] :is(input, button:not(:disabled))')
      ;(next ?? addButton.current)?.focus({ preventScroll: true })
    })
  }

  return (
    <div ref={area} className="flex flex-wrap items-start gap-x-3 max-md:[&_:is(button,input)]:scroll-my-28">
      <span className="text-muted-foreground flex min-h-11 w-16 shrink-0 items-center text-base">
        {feature.roles[role]}
      </span>
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
        <ul aria-label={title} className="flex flex-wrap gap-2">
          {holders.map((member) => {
            const fixed = member.id === viewerId && isAdminRole(feature, role)
            return (
              <li
                key={member.id}
                className={cn(
                  'bg-highlight text-highlight-foreground flex min-h-11 max-w-full items-center rounded-3xl pl-4 text-base font-semibold',
                  fixed && 'pr-4',
                )}
              >
                <MemberTag member={member} namesakes={namesakes} />
                {fixed ? (
                  <span className="pl-1.5 font-normal">나</span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="hover:text-highlight-foreground size-11 shrink-0 rounded-full text-base hover:bg-black/5"
                    aria-label={`${memberLabel(member)} ${title} 빼기`}
                    disabled={!ready}
                    pending={isSaving(member.id)}
                    onClick={() => void change(member, false)}
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </li>
            )
          })}
          <li>
            <Button
              ref={addButton}
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4 text-base"
              aria-expanded={picking}
              aria-label={picking ? `${title} 추가 닫기` : `${title} 추가`}
              disabled={!ready}
              onClick={() => onPicking(!picking)}
            >
              {picking ? <X aria-hidden /> : <Plus aria-hidden />}
              {picking ? '닫기' : '추가'}
            </Button>
          </li>
        </ul>
        {picking && (
          <MemberPicker
            title={title}
            asks={isAdminRole(feature, role)}
            members={others}
            holders={holders}
            namesakes={namesakes}
            isSaving={isSaving}
            onPick={(member) => void change(member, true)}
          />
        )}
      </div>
    </div>
  )
}

function MemberTag({ member, namesakes }: { member: Member; namesakes: Set<string> }) {
  const { display_name: name, email } = member
  return (
    <span className="min-w-0 [overflow-wrap:anywhere]">
      {name || email}
      {name && namesakes.has(name) && <span className="font-normal"> {email}</span>}
    </span>
  )
}

function MemberPicker({
  title,
  asks,
  members,
  holders,
  namesakes,
  isSaving,
  onPick,
}: {
  title: string
  asks: boolean
  members: Member[]
  holders: Member[]
  namesakes: Set<string>
  isSaving: (id: string) => boolean
  onPick: (member: Member) => void
}) {
  const [searchable] = useState(members.length >= SEARCH_FROM)
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState<{ id: string; at: string } | null>(null)
  const { blocking, block } = useTapBlock(false)
  const asking = asked && members.find((member) => member.id === asked.id && member.updated_at === asked.at)
  const found = findMembers(members, query)
  const matches = members.filter((member) => !found || found.has(member.id))
  const added = query.trim() !== '' && (findMembers(holders, query)?.size ?? 0) > 0
  const hidden = matches.length - SHOWN

  return (
    <div
      data-picker
      role="group"
      aria-label={`${title} 추가할 사람`}
      className={cn('bg-muted/60 flex flex-wrap gap-2 rounded-2xl p-2', blocking && 'pointer-events-none')}
    >
      {asking ? (
        <div className="p-1">
          <ConfirmButtons
            label={`${memberLabel(asking)} 관리자로 추가 확인`}
            question={`${memberLabel(asking)} 계정이 모든 사람의 계정과 권한을 바꿀 수 있게 돼요.`}
            action="관리자로 추가"
            onConfirm={() => {
              block()
              setAsked(null)
              onPick(asking)
            }}
            onCancel={() => {
              block()
              setAsked(null)
            }}
          />
        </div>
      ) : (
        <>
          {searchable && (
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="이름, 이메일로 찾기"
              aria-label={`${title} 추가할 사람 찾기`}
              className="bg-background h-11 w-full text-base md:text-base"
            />
          )}
          {matches.slice(0, SHOWN).map((member) => (
            <Button
              key={member.id}
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full shrink rounded-full px-4 py-1.5 text-left text-base whitespace-normal"
              pending={isSaving(member.id)}
              onClick={() => {
                if (!asks) return onPick(member)
                block()
                setAsked({ id: member.id, at: member.updated_at })
              }}
            >
              <MemberTag member={member} namesakes={namesakes} />
            </Button>
          ))}
          {hidden > 0 && (
            <p className="text-muted-foreground flex min-h-11 items-center px-2 text-base">
              {hidden}명 더 있어요. 이름으로 찾아 주세요.
            </p>
          )}
          {matches.length === 0 && (
            <p className="text-muted-foreground flex min-h-11 items-center px-2 text-base">
              {added && '이미 추가한 사람이에요.'}
              {!added &&
                (query.trim() ? '찾는 사람이 없어요. 승인한 사람만 나와요.' : '승인한 사람을 모두 추가했어요.')}
            </p>
          )}
        </>
      )}
    </div>
  )
}
