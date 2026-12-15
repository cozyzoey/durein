'use client'

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Minus, Plus } from 'lucide-react'

import { PANEL_LABELS, type Block, type BlockType, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

import { AddBlockMenu } from './add-block-menu'
import { type BlockActions, BlockCard } from './block-card'

export function FillBar({ fill }: { fill: number }) {
  const color = fill > 100 ? 'bg-destructive' : fill > 90 ? 'bg-amber-500' : 'bg-emerald-600'
  return (
    <div className="flex items-center gap-2" title="A4 인쇄 기준 채움 정도">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${Math.min(100, fill)}%` }} />
      </div>
      <span className={cn('text-base tabular-nums', fill > 100 ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
        {fill}%
      </span>
    </div>
  )
}

export function PanelColumn({
  panel,
  blocks,
  fill,
  scale,
  openId,
  setOpenId,
  onScale,
  onAdd,
  actionsFor,
  bulletinDate,
}: {
  panel: PanelKey
  blocks: Block[]
  fill: number
  scale: number
  openId: string | null
  setOpenId: (id: string | null) => void
  onScale: (scale: number) => void
  onAdd: (index: number, type: BlockType) => void
  actionsFor: (block: Block, index: number) => BlockActions
  bulletinDate: string
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `panel:${panel}`, data: { panel } })
  const overflow = fill > 100

  return (
    <section
      aria-label={PANEL_LABELS[panel]}
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-3 rounded-xl border-2 bg-muted/40 p-3',
        overflow ? 'border-destructive/60' : 'border-transparent',
        isOver && 'border-dashed border-ring',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{PANEL_LABELS[panel]}</h2>
        <div className="flex items-center gap-2">
          <FillBar fill={fill} />
          <div className="flex items-center rounded-md border bg-background">
            <Button variant="ghost" size="icon" className="size-11" aria-label="글자 줄이기" onClick={() => onScale(scale - 0.05)}>
              <Minus />
            </Button>
            <span className="w-12 text-center text-base tabular-nums">{Math.round(scale * 100)}%</span>
            <Button variant="ghost" size="icon" className="size-11" aria-label="글자 키우기" onClick={() => onScale(scale + 0.05)}>
              <Plus />
            </Button>
          </div>
        </div>
      </div>
      {overflow && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive/10 px-3 py-2 text-base text-destructive">
          A4 한 면을 넘어요. 인쇄하면 아래가 잘려요.
          <Button variant="outline" className="h-11 text-base" onClick={() => onScale(scale * (100 / fill) - 0.01)}>
            글자 줄여 맞추기
          </Button>
        </div>
      )}
      <div ref={setNodeRef} className="flex min-h-24 flex-col gap-3">
        <SortableContext id={panel} items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          {blocks.map((block, index) => (
            <BlockCard
              key={block.id}
              block={block}
              panel={panel}
              index={index}
              count={blocks.length}
              open={openId === block.id}
              onToggle={() => setOpenId(openId === block.id ? null : block.id)}
              actions={actionsFor(block, index)}
              bulletinDate={bulletinDate}
            />
          ))}
        </SortableContext>
        {blocks.length === 0 && (
          <p className="rounded-lg border border-dashed py-8 text-center text-base text-muted-foreground">
            블록을 여기로 끌어오거나 추가하세요
          </p>
        )}
      </div>
      <AddBlockMenu
        onPick={(type) => onAdd(blocks.length, type)}
        trigger={
          <Button variant="outline" className="h-11 border-dashed text-base">
            <Plus /> 블록 추가
          </Button>
        }
      />
    </section>
  )
}
