import { ChevronRight, Heart } from 'lucide-react'
import { useState } from 'react'

import { type Block, type BulletinDoc, type CoverBlock, PANEL_LABELS, SIDES } from '@/entities/bulletin/model/types'
import { matchesQuery } from '@/entities/duty/model/grid'
import type { BoardId } from '@/entities/duty/model/types'
import { useMyName } from '@/entities/viewer/model/use-my-name'
import { NameSheet } from '@/features/my-name/ui/name-sheet'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { MM, ScaledBox } from '@/shared/ui/scaled-box'
import { BlockView, SheetRoot, SpreadView } from '@/widgets/bulletin-sheet'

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
  const index = Math.max(0, tabs.indexOf(current))

  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3 px-5">
        <section className="enter relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#dfe8fd_0%,var(--color-primary)_45%,#2246a8_100%)] px-5.5 pt-6 pb-5.5 text-primary-foreground shadow-[0_12px_32px_rgb(47_98_234/0.28)]">
          <div className="hero-light pointer-events-none absolute -top-30 -right-22 size-75 rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.38),transparent_70%)]" />
          <div className="relative flex flex-col gap-1.5">
            <span className="text-base font-semibold opacity-90">
              {latest ? '이번 주' : '지난 주보'} · {cover?.issueLabel || issueLabel}
            </span>
            <span className="text-[30px] leading-tight font-extrabold tracking-tight">
              {sermon || cover?.motto || cover?.churchName || '두레교회'}
            </span>
            {subline && <span className="text-base opacity-90">{subline}</span>}
          </div>
        </section>
        <MyDutyCard duties={duties} latest={latest} />
      </div>

      <div className="sticky top-15 z-20 mx-auto flex w-full max-w-xl items-center gap-2 bg-canvas/90 px-5 pt-1 pb-3 backdrop-blur-md">
        {mode === 'flow' && tabs.length > 1 && (
          <div role="tablist" className="relative grid flex-1 rounded-2xl bg-border p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
            <span
              aria-hidden
              className="absolute inset-y-1 left-1 rounded-xl bg-card shadow-[0_1px_3px_rgb(25_31_40/0.12)] transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ width: `calc((100% - 0.5rem) / ${tabs.length})`, transform: `translateX(${index * 100}%)` }}
            />
            {tabs.map((tab) => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={tab.key === current?.key}
                onClick={() => setActive(tab.key)}
                className={cn(
                  'relative h-10 text-base font-medium text-muted-foreground transition-colors',
                  tab.key === current?.key && 'font-bold text-foreground',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setMode(mode === 'flow' ? 'a4' : 'flow')}
          className="press ml-auto hidden h-11 rounded-xl bg-card px-4 text-base font-semibold shadow-[0_1px_3px_rgb(25_31_40/0.08)] lg:block"
        >
          {mode === 'flow' ? 'A4 펼침면' : '한 줄 보기'}
        </button>
      </div>

      {mode === 'flow' ? (
        <div key={current?.key} className="mx-auto flex w-full max-w-xl flex-col gap-3 px-5">
          {current?.blocks.map((block) => (
            <div key={block.id} className="card enter px-5 py-1">
              <SheetRoot variant="screen">
                <BlockView block={block} />
              </SheetRoot>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-6 px-8 pb-6">
          {SIDES.map((side) => (
            <div key={side.key} className="mx-auto w-full max-w-5xl">
              <p className="mb-2 text-base font-semibold">{side.label}</p>
              <div className="card overflow-hidden">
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

function MyDutyCard({ duties, latest }: { duties: ReaderDuty[]; latest: boolean }) {
  const { name } = useMyName()
  if (!name) {
    return (
      <NameSheet
        trigger={
          <button type="button" className="press card enter flex w-full items-center gap-3.5 px-5 py-4.5 text-left">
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
    <AppLink href={`/roster/${mine[0].board}`} className="press card enter flex items-center gap-3.5 px-5 py-4.5">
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
