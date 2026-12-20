import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Lock, Plus } from 'lucide-react'

import {
  BLOCK_TYPE_LABELS,
  PANEL_LABELS,
  type Block,
  type BlockType,
  type PanelKey,
} from '@/entities/bulletin/model/types'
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
      <div className="bg-border h-1.5 w-20 overflow-hidden rounded-full">
        <div
          className={cn('h-full rounded-full transition-[width] duration-500', color)}
          style={{ width: `${Math.min(100, fill)}%` }}
        />
      </div>
      <span className={cn('text-base', fill > 100 ? 'text-destructive font-semibold' : 'text-muted-foreground')}>
        {fillLabel(fill)}
      </span>
    </div>
  )
}

export function PanelColumn({
  panel,
  blocks,
  fill,
  issues,
  openId,
  setOpenId,
  onAdd,
  actionsFor,
  bulletinDate,
}: {
  panel: PanelKey
  blocks: Block[]
  fill: number
  issues: Record<string, BlockIssue>
  openId: string | null
  setOpenId: (id: string | null) => void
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
        isOver && 'border-ring border-dashed',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{PANEL_LABELS[panel]}</h2>
        <div className="flex items-center gap-2">
          <FillBar fill={fill} />
        </div>
      </div>
      {overflow && (
        <div className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-base">
          A4 한 면을 넘어요. 인쇄하면 아래가 잘려요. 내용을 줄이거나 템플릿에서 글자 배율을 줄이세요.
        </div>
      )}
      {troubled.length > 0 && (
        <div className="bg-destructive/10 text-destructive rounded-md px-3 py-2 text-base">
          {troubled.map((b) => BLOCK_TYPE_LABELS[b.type]).join(', ')} 칸이 넘치거나 다른 블록과 겹쳐요. 내용을 줄이거나
          템플릿에서 칸을 키우세요.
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
          <p className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-base">
            블록을 여기로 끌어오거나 추가하세요
          </p>
        )}
      </div>
      <AddBlockMenu
        onPick={(type) => onAdd(blocks.length, type)}
        trigger={
          <Button
            variant="outline"
            className="press text-muted-foreground h-14 rounded-[20px] border-2 border-dashed bg-transparent text-base font-semibold shadow-none"
          >
            <Plus /> 블록 추가
          </Button>
        }
      />
      {fixed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-muted-foreground flex items-center gap-1.5 pt-2 text-base font-semibold">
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
