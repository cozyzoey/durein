import { createFileRoute } from '@tanstack/react-router'
import {
  CalendarDays,
  ChevronRight,
  HandHeart,
  History,
  LogIn,
  LogOut,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { BOARD_IDS, BOARD_LABELS, type BoardId } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { canEdit, ROLE_LABELS } from '@durein/platform/viewer'
import { useViewer } from '@durein/platform/use-viewer'
import { FeedbackSheet } from '@/features/feedback/ui/feedback-sheet'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { PUBLIC_CACHE } from '@durein/platform/cache'
import { canSeeUnreleased } from '@durein/platform/release'
import { pageHead } from '@durein/platform/head'
import { openModules } from '@/shared/config/modules'
import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'
import { PageBody, PageHeader } from '@durein/ui/page-header'
import { HistorySheet } from '@/widgets/change-timeline/ui/history-sheet'

export const Route = createFileRoute('/_app/more')({
  headers: () => ({ 'Cache-Control': PUBLIC_CACHE }),
  head: () => pageHead('전체'),
  component: MorePage,
})

const ROW = 'press flex min-h-15 w-full items-center gap-3.5 px-4 text-left text-[17px]'

const BOARD_ROWS = {
  serving: { icon: <CalendarDays />, tone: 'bg-sea-soft text-sea-ink', label: '섬김표 편집' },
  volunteer: { icon: <HandHeart />, tone: 'bg-plum-soft text-plum-ink', label: '봉사표 편집' },
}

function RowIcon({ children, tone }: { children: ReactNode; tone: string }) {
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5', tone)}>
      {children}
    </span>
  )
}

function Chevron() {
  return <ChevronRight className="text-muted-foreground/50 size-5" aria-hidden />
}

function LinkRow({ href, icon, tone, label }: { href: string; icon: ReactNode; tone: string; label: string }) {
  return (
    <AppLink href={href} className={ROW}>
      <RowIcon tone={tone}>{icon}</RowIcon>
      <span className="flex-1">{label}</span>
      <Chevron />
    </AppLink>
  )
}

function HistoryRow({ board }: { board: BoardId }) {
  return (
    <HistorySheet
      board={board}
      trigger={
        <button type="button" className={ROW}>
          <RowIcon tone="bg-muted text-muted-foreground">
            <History />
          </RowIcon>
          <span className="flex-1">{BOARD_LABELS[board]} 변경 이력</span>
          <Chevron />
        </button>
      }
    />
  )
}

function MorePage() {
  const { viewer, ready } = useViewer()
  const showBulletin = canSeeUnreleased(viewer) && canEdit(viewer, 'bulletin')
  const boards = BOARD_IDS.filter((board) => canEdit(viewer, board))
  const editsPeople = canEdit(viewer, 'people')
  const modules = openModules(viewer)
  const { name } = useMyName()
  const initial = name ? name.slice(0, 1) : '?'
  const profileBody = (
    <>
      <span className="bg-highlight text-highlight-foreground flex size-13 shrink-0 items-center justify-center rounded-full text-xl font-extrabold">
        {initial}
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-lg font-bold">
          {name ? `${name}님` : viewer.role === 'rejected' ? '내 정보' : '이름을 알려 주세요'}
        </span>
        <span className="text-muted-foreground text-base">
          {viewer.userId && viewer.role ? `${ROLE_LABELS[viewer.role]} · 내 정보` : '섬김표에서 내 이름을 찾아요'}
        </span>
      </span>
      <Chevron />
    </>
  )

  return (
    <main className="w-full pb-8">
      <PageHeader title="전체" className="max-md:max-w-lg" />
      <PageBody className="flex max-w-lg flex-col px-0 md:grid md:max-w-320 md:grid-cols-2 md:items-start md:gap-x-10 md:px-4 lg:px-8">
        <div className="flex flex-col">
          {viewer.userId ? (
            <AppLink href="/me" className="press enter flex items-center gap-3.5 px-4 py-5">
              {profileBody}
            </AppLink>
          ) : (
            <NameSheet
              trigger={
                <button type="button" className="press enter flex w-full items-center gap-3.5 px-4 py-5 text-left">
                  {profileBody}
                </button>
              }
            />
          )}
          {modules.length > 0 && (
            <section className="enter border-muted border-t-12 py-2 md:border-t-0">
              <h2 className="text-muted-foreground px-4 pt-3 pb-1 text-base font-bold">메뉴</h2>
              {modules.map(({ id, name, icon: Icon }) => (
                <LinkRow
                  key={id}
                  href={`/${id}`}
                  icon={<Icon />}
                  tone="bg-highlight text-highlight-foreground"
                  label={name}
                />
              ))}
            </section>
          )}
          {(showBulletin || boards.length > 0 || editsPeople || viewer.isAdmin) && (
            <section className="enter border-muted border-t-12 py-2 md:border-t-0">
              <h2 className="text-muted-foreground px-4 pt-3 pb-1 text-base font-bold">편집</h2>
              {showBulletin && (
                <LinkRow
                  href="/bulletins"
                  icon={<Newspaper />}
                  tone="bg-highlight text-highlight-foreground"
                  label="주보 편집"
                />
              )}
              {boards.map((board) => (
                <LinkRow key={board} href={`/roster/${board}/edit`} {...BOARD_ROWS[board]} />
              ))}
              {boards.map((board) => (
                <HistoryRow key={board} board={board} />
              ))}
              {editsPeople && (
                <LinkRow href="/people" icon={<Users />} tone="bg-muted text-muted-foreground" label="사람·팀" />
              )}
              {viewer.isAdmin && (
                <>
                  <LinkRow
                    href="/settings/members"
                    icon={<ShieldCheck />}
                    tone="bg-muted text-muted-foreground"
                    label="계정과 권한"
                  />
                  <LinkRow
                    href="/settings/feedback"
                    icon={<MessagesSquare />}
                    tone="bg-muted text-muted-foreground"
                    label="받은 의견"
                  />
                </>
              )}
            </section>
          )}
        </div>
        <section className="enter border-muted border-t-12 py-2 md:border-t-0">
          <h2 className="text-muted-foreground hidden px-4 pt-3 pb-1 text-base font-bold md:block">도움</h2>
          <FeedbackSheet
            trigger={
              <button type="button" className={ROW}>
                <RowIcon tone="bg-orange-50 text-orange-700">
                  <MessageSquare />
                </RowIcon>
                <span className="flex-1">의견 보내기</span>
                <Chevron />
              </button>
            }
          />
          {ready &&
            (viewer.userId ? (
              <form action="/auth/signout" method="post">
                <button type="submit" className={ROW}>
                  <RowIcon tone="bg-muted text-muted-foreground">
                    <LogOut />
                  </RowIcon>
                  <span className="flex-1">로그아웃</span>
                </button>
              </form>
            ) : (
              <AppLink href="/login" className={ROW}>
                <RowIcon tone="bg-muted text-muted-foreground">
                  <LogIn />
                </RowIcon>
                <span className="flex-1">로그인</span>
              </AppLink>
            ))}
        </section>
      </PageBody>
    </main>
  )
}
