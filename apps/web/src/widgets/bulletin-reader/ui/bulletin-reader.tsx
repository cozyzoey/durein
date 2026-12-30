import { ChevronRight, HandHeart, Heart } from 'lucide-react'
import { useRef, useState } from 'react'

import { issueDisplay } from '@/entities/bulletin/model/issue'
import { type Block, type BulletinDoc, type CoverBlock, PANEL_LABELS, SIDES } from '@/entities/bulletin/model/types'
import { matchesQuery } from '@/entities/duty/model/grid'
import { BOARD_IDS, type BoardId } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { parseIsoDate, shortDate } from '@durein/platform/dates'
import { useScrollHidden } from '@/shared/lib/use-scroll-hidden'
import { cn } from '@durein/ui/lib/utils'
import { AppLink } from '@durein/ui/app-link'
import { ChoiceTabs } from '@durein/ui/choice-tabs'
import { MM, ScaledBox } from '@durein/ui/scaled-box'
import { SheetRoot, SpreadView } from '@/widgets/bulletin-sheet'

import { ScreenBlocks } from './screen-blocks'

export type ReaderDuty = { board: BoardId; date: string; group: string; role: string; value: string }

const DUTY_WORDS: Record<BoardId, string> = { serving: '섬김', volunteer: '봉사' }

type Tab = { key: string; label: string; blocks: Block[] }

const SCREEN_HIDDEN = new Set<Block['type']>(['cover', 'roster', 'schedule', 'reserved'])

function readerTabs(doc: BulletinDoc): Tab[] {
  const visible = (blocks: Block[]) => blocks.filter((b) => !SCREEN_HIDDEN.has(b.type))
  return [
    { key: 'day', label: PANEL_LABELS.day, blocks: visible(doc.panels.day) },
    { key: 'pm', label: PANEL_LABELS.pm, blocks: visible(doc.panels.pm) },
    { key: 'notice', label: '소식', blocks: [...visible(doc.panels.cover), ...visible(doc.panels.notice)] },
  ].filter((tab) => tab.blocks.length > 0)
}

function orderContent(doc: BulletinDoc, name: string) {
  return doc.panels.day
    .flatMap((b) => (b.type === 'order' ? b.rows : []))
    .find((r) => r.name.replace(/\s/g, '') === name && r.content.trim())
    ?.content.trim()
}

function coverOf(doc: BulletinDoc) {
  return Object.values(doc.panels)
    .flat()
    .find((b): b is CoverBlock => b.type === 'cover')
}

export function BulletinReader({
  doc,
  issueLabel,
  latest,
  duties,
  dutySunday,
  today,
}: {
  doc: BulletinDoc
  issueLabel: string
  latest: boolean
  duties: ReaderDuty[]
  dutySunday: string
  today: string
}) {
  const tabs = readerTabs(doc)
  const [active, setActive] = useState(tabs[0]?.key ?? 'day')
  const panel = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'flow' | 'a4'>('flow')
  const cover = coverOf(doc)
  const sermon = orderContent(doc, '설교')
  const subline = sermon ? orderContent(doc, '성경봉독') : cover?.motto && cover.churchName
  const current = tabs.find((t) => t.key === active) ?? tabs[0]
  const hidden = useScrollHidden()

  function changeTab(key: string) {
    setActive(key)
    const el = panel.current
    if (el && el.getBoundingClientRect().top < parseFloat(getComputedStyle(el).scrollMarginTop))
      el.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="flex flex-col">
      <div className="md:hero-tint relative mx-auto flex w-full max-w-xl flex-col overflow-hidden md:max-w-none">
        <div className="hero-light pointer-events-none absolute -top-32 -right-22 size-70 rounded-full bg-[radial-gradient(circle,rgb(47_98_234/0.22),transparent_70%)] md:-top-55 md:-right-15 md:size-105" />
        <div className="relative flex w-full flex-col md:mx-auto md:max-w-320 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-8 md:gap-y-6 md:px-8 md:pt-10 md:pb-11 lg:px-12">
          <section className="enter hero-tint flex flex-col gap-1.5 px-4 pt-7 pb-7.5 md:min-w-0 md:flex-[1_1_420px] md:bg-none md:p-0">
            <span className="bg-primary text-primary-foreground flex h-7.5 items-center self-start rounded-full px-3 text-base font-bold md:h-8.5 md:px-3.5 md:text-[17px]">
              {latest ? '이번 주' : '지난 주보'} · {issueDisplay(cover?.issueLabel || issueLabel)}
            </span>
            <span className="mt-1.5 text-[32px] leading-tight font-extrabold tracking-tight wrap-break-word break-keep md:text-5xl md:leading-[1.2]">
              {sermon || cover?.motto || cover?.churchName || '두레교회'}
            </span>
            {subline && <span className="text-muted-foreground text-base md:text-lg">{subline}</span>}
          </section>
          <div className="flex flex-col empty:hidden md:grid md:w-full md:grid-cols-2 md:gap-3 lg:w-95 lg:flex-none lg:grid-cols-1">
            <MyDutyRows duties={duties} when={dutyWhen(latest, dutySunday, today)} sunday={dutySunday} />
          </div>
        </div>
      </div>

      <div
        className={cn(
          'bg-background sticky top-15 z-20 mx-auto flex w-full max-w-xl items-center gap-2 px-4 py-2 transition-[top] duration-300 md:top-0 md:max-w-none md:px-8 md:pt-5 md:pb-4 lg:static lg:max-w-320 lg:bg-transparent lg:px-12 lg:pt-6 lg:pb-0',
          hidden && '-top-24 md:-top-24',
        )}
      >
        {mode === 'flow' && tabs.length > 1 && (
          <ChoiceTabs
            className="flex-1 md:max-w-140 lg:hidden"
            items={tabs.map(({ key, label }) => ({ key, label }))}
            value={current?.key ?? ''}
            onChange={changeTab}
          />
        )}
        <button
          type="button"
          onClick={() => setMode(mode === 'flow' ? 'a4' : 'flow')}
          className="press bg-secondary ml-auto hidden h-12 rounded-[14px] px-4 text-base font-semibold lg:block"
        >
          {mode === 'flow' ? 'A4 펼침면' : '한 줄 보기'}
        </button>
      </div>

      {mode === 'flow' ? (
        <>
          <div
            ref={panel}
            key={current?.key}
            className="divide-canvas mx-auto flex w-full max-w-xl scroll-mt-32 flex-col divide-y-12 md:max-w-none md:scroll-mt-22 lg:hidden"
          >
            {current && <ScreenBlocks blocks={current.blocks} />}
          </div>
          <div className="mx-auto hidden w-full max-w-320 gap-12 px-12 [column-rule:1px_solid_var(--color-border)] min-[1360px]:columns-3 lg:block lg:columns-2">
            <ScreenBlocks blocks={tabs.flatMap((t) => t.blocks)} />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-6 px-8 pb-6">
          {SIDES.map((side) => (
            <div key={side.key} className="mx-auto w-full max-w-5xl">
              <p className="mb-2 text-base font-semibold">{side.label}</p>
              <div className="overflow-hidden rounded-2xl shadow-[0_0_0_1px_var(--border)]">
                <ScaledBox width={297 * MM} height={210 * MM}>
                  <SheetRoot variant="print">
                    <SpreadView doc={doc} side={side.key} />
                  </SheetRoot>
                </ScaledBox>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const DUTY_ROW =
  'press enter flex w-full items-center gap-3.5 border-b border-border px-4 py-5 text-left md:min-w-0 md:rounded-[20px] md:border-0 md:bg-card md:px-5 md:py-4 md:shadow-[0_1px_2px_rgb(31_28_25/0.04),0_8px_24px_rgb(31_28_25/0.08)]'

function dutyWhen(latest: boolean, sunday: string, today: string) {
  if (!latest) return '이 주'
  if (sunday === today) return '오늘'
  const d = parseIsoDate(sunday)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
}

function MyDutyRows({ duties, when, sunday }: { duties: ReaderDuty[]; when: string; sunday: string }) {
  const { name } = useMyName()
  if (!name) {
    return (
      <NameSheet
        trigger={
          <button type="button" className={DUTY_ROW}>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-lg font-bold">내 섬김과 봉사를 먼저 볼까요?</span>
              <span className="text-muted-foreground text-base">이름을 알려 주시면 찾아 드려요</span>
            </span>
            <span className="bg-highlight text-highlight-foreground flex h-10 items-center rounded-xl px-3.5 text-base font-bold">
              입력
            </span>
          </button>
        }
      />
    )
  }
  const mine = duties.filter((d) => matchesQuery(d.value, name))
  return BOARD_IDS.map((board) => {
    const items = mine.filter((d) => d.board === board)
    if (items.length === 0) return null
    return (
      <AppLink key={board} href={`/roster/${board}`} className={DUTY_ROW}>
        <span className="bg-mine text-mine-foreground flex size-11 shrink-0 items-center justify-center rounded-2xl">
          {board === 'serving' ? <Heart className="size-5.5" /> : <HandHeart className="size-5.5" />}
        </span>
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="text-muted-foreground text-base">
            {name}님, {when} {DUTY_WORDS[board]}
          </span>
          <span className="text-lg font-bold break-keep">
            {items
              .map((d) => [d.date !== sunday && shortDate(d.date), d.group, d.role].filter(Boolean).join(' '))
              .join(', ')}
          </span>
        </span>
        <ChevronRight className="text-muted-foreground/50 size-5" />
      </AppLink>
    )
  })
}
