import { ChevronRight, Heart } from 'lucide-react'
import { useState } from 'react'

import { issueDisplay } from '@/entities/bulletin/model/issue'
import { type Block, type BulletinDoc, type CoverBlock, PANEL_LABELS, SIDES } from '@/entities/bulletin/model/types'
import { matchesQuery } from '@/entities/duty/model/grid'
import type { BoardId } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { AppLink } from '@/shared/ui/app-link'
import { ChoiceTabs } from '@/shared/ui/choice-tabs'
import { MM, ScaledBox } from '@/shared/ui/scaled-box'
import { SheetRoot, SpreadView } from '@/widgets/bulletin-sheet'

import { ScreenBlocks } from './screen-blocks'

export type ReaderDuty = { board: BoardId; group: string; role: string; value: string }

type Tab = { key: string; label: string; blocks: Block[] }

const SCREEN_HIDDEN = new Set<Block['type']>(['cover', 'roster', 'schedule'])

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
}: {
  doc: BulletinDoc
  issueLabel: string
  latest: boolean
  duties: ReaderDuty[]
}) {
  const tabs = readerTabs(doc)
  const [active, setActive] = useState(tabs[0]?.key ?? 'day')
  const [mode, setMode] = useState<'flow' | 'a4'>('flow')
  const cover = coverOf(doc)
  const sermon = orderContent(doc, '설교')
  const subline = sermon ? orderContent(doc, '성경봉독') : cover?.motto && cover.churchName
  const current = tabs.find((t) => t.key === active) ?? tabs[0]

  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-xl flex-col">
        <section className="enter hero-tint relative overflow-hidden px-4 pt-7 pb-7.5">
          <div className="hero-light pointer-events-none absolute -top-32 -right-22 size-70 rounded-full bg-[radial-gradient(circle,rgb(47_98_234/0.22),transparent_70%)]" />
          <div className="relative flex flex-col gap-1.5">
            <span className="flex h-7.5 items-center self-start rounded-full bg-primary px-3 text-base font-bold text-primary-foreground">
              {latest ? '이번 주' : '지난 주보'} · {issueDisplay(cover?.issueLabel || issueLabel)}
            </span>
            <span className="mt-1.5 text-[32px] leading-tight font-extrabold tracking-tight break-keep text-balance wrap-break-word">
              {sermon || cover?.motto || cover?.churchName || '두레교회'}
            </span>
            {subline && <span className="text-base text-muted-foreground">{subline}</span>}
          </div>
        </section>
        <MyDutyRow duties={duties} latest={latest} />
      </div>

      <div className="sticky top-15 z-20 mx-auto flex w-full max-w-xl items-center gap-2 bg-background/95 px-4 pt-4 pb-3 backdrop-blur-md">
        {mode === 'flow' && tabs.length > 1 && (
          <ChoiceTabs className="flex-1" items={tabs.map(({ key, label }) => ({ key, label }))} value={current?.key ?? ''} onChange={setActive} />
        )}
        <button
          type="button"
          onClick={() => setMode(mode === 'flow' ? 'a4' : 'flow')}
          className="press ml-auto hidden h-12 rounded-[14px] bg-muted px-4 text-base font-semibold lg:block"
        >
          {mode === 'flow' ? 'A4 펼침면' : '한 줄 보기'}
        </button>
      </div>

      {mode === 'flow' ? (
        <div key={current?.key} className="mx-auto flex w-full max-w-xl flex-col divide-y-12 divide-muted">
          {current && <ScreenBlocks blocks={current.blocks} />}
        </div>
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

const DUTY_ROW = 'press enter flex w-full items-center gap-3.5 border-b border-muted px-4 py-5 text-left'

function MyDutyRow({ duties, latest }: { duties: ReaderDuty[]; latest: boolean }) {
  const { name } = useMyName()
  if (!name) {
    return (
      <NameSheet
        trigger={
          <button type="button" className={DUTY_ROW}>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-lg font-bold">내 섬김을 먼저 볼까요?</span>
              <span className="text-base text-muted-foreground">이름을 알려 주시면 찾아 드려요</span>
            </span>
            <span className="flex h-10 items-center rounded-xl bg-highlight px-3.5 text-base font-bold text-primary">입력</span>
          </button>
        }
      />
    )
  }
  const mine = duties.filter((d) => matchesQuery(d.value, name))
  if (mine.length === 0) return null
  return (
    <AppLink href={`/roster/${mine[0].board}`} className={DUTY_ROW}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-highlight text-primary">
        <Heart className="size-5.5" />
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-base text-muted-foreground">
          {name}님, {latest ? '이번 주' : '이 주'} 섬김
        </span>
        <span className="text-lg font-bold">{mine.map((d) => [d.group, d.role].filter(Boolean).join(' ')).join(', ')}</span>
      </span>
      <ChevronRight className="size-5 text-muted-foreground/50" />
    </AppLink>
  )
}
