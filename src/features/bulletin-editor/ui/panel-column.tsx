
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Lock, Minus, Plus } from 'lucide-react'

import { BLOCK_TYPE_LABELS, PANEL_LABELS, type Block, type BlockType, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import type { BlockIssue } from '@/widgets/bulletin-sheet'

import { AddBlockMenu } from '@/entities/bulletin/ui/add-block-menu'
import { type BlockActions, BlockCard } from './block-card'

function fillLabel(fill: number) {
  if (fill > 100) return '넘쳐요'
  if (fill > 95) return '꽉 찼어요'
  if (fill > 80) return '거의 찼어요'
  return '여유 있어요'
}

export function FillBar({ fill }: { fill: number }) {
  const color = fill > 100 ? 'bg-destructive' : fill > 80 ? 'bg-amber-500' : 'bg-primary'
  return (
    <div className="flex items-center gap-2" title={`A4 한 면 기준 ${fill}% 찼어요`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-border">
        <div className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${Math.min(100, fill)}%` }} />
      </div>
      <span className={cn('text-base', fill > 100 ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{fillLabel(fill)}</span>
    </div>
  )
}

export function PanelColumn({
  panel,
  blocks,
  fill,
  issues,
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
  issues: Record<string, BlockIssue>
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
  const flows = blocks.filter((b) => !b.frame && b.type !== 'reserved')
  const fixed = blocks.filter((b) => b.frame && b.type !== 'reserved')
  const troubled = blocks.filter((b) => issues[b.id])

  return (
    <section
      aria-label={PANEL_LABELS[panel]}
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-3 rounded-3xl border-2 p-1 md:p-3',
        overflow ? 'border-destructive/60' : 'border-transparent',
        isOver && 'border-dashed border-ring',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{PANEL_LABELS[panel]}</h2>
        <div className="flex items-center gap-2">
          <FillBar fill={fill} />
          <div className="flex items-center rounded-xl bg-card shadow-[0_1px_2px_rgb(25_31_40/0.06)]" title="글자 크기">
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
      {troubled.length > 0 && (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-base text-destructive">
          {troubled.map((b) => BLOCK_TYPE_LABELS[b.type]).join(', ')} 칸이 넘치거나 다른 블록과 겹쳐요. 내용을 줄이거나 템플릿에서 칸을 키우세요.
        </div>
      )}
      <div ref={setNodeRef} className="flex min-h-24 flex-col gap-3">
        <SortableContext id={panel} items={flows.map((b) => b.id)} strategy={verticalListSortingStrategy}>
          {flows.map((block, index) => (
            <BlockCard
              key={block.id}
              block={block}
              panel={panel}
              index={index}
              count={flows.length}
              open={openId === block.id}
              onToggle={() => setOpenId(openId === block.id ? null : block.id)}
              actions={actionsFor(block, index)}
              bulletinDate={bulletinDate}
            />
          ))}
        </SortableContext>
        {flows.length === 0 && (
          <p className="rounded-lg border border-dashed py-8 text-center text-base text-muted-foreground">
            블록을 여기로 끌어오거나 추가하세요
          </p>
        )}
      </div>
      <AddBlockMenu
        onPick={(type) => onAdd(blocks.length, type)}
        trigger={
          <Button variant="outline" className="press h-14 rounded-[20px] border-2 border-dashed bg-transparent text-base font-semibold text-muted-foreground shadow-none">
            <Plus /> 블록 추가
          </Button>
        }
      />
      {fixed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="flex items-center gap-1.5 pt-2 text-base font-semibold text-muted-foreground">
            <Lock className="size-4" /> 템플릿 고정 칸
          </h3>
          {fixed.map((block, index) => (
            <BlockCard
              key={block.id}
              block={block}
              panel={panel}
              index={index}
              count={fixed.length}
              locked
              open={openId === block.id}
              onToggle={() => setOpenId(openId === block.id ? null : block.id)}
              actions={actionsFor(block, index)}
              bulletinDate={bulletinDate}
            />
          ))}
        </div>
      )}
    </section>
  )
}
