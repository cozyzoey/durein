import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, MoreHorizontal, Pin, Plus } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { canConvertToText } from '@/entities/bulletin/model/convert'
import {
  BLOCK_TYPE_LABELS,
  type Block,
  type BlockType,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
} from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'
import { Button } from '@durein/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@durein/ui/dropdown-menu'
import { BlockView, SheetRoot } from '@/widgets/bulletin-sheet'

import { AddBlockMenu } from './add-block-menu'
import { BlockEditor } from './editors/block-editor'

export type BlockActions = {
  change: (block: Block) => void
  shift: (delta: -1 | 1) => void
  moveTo: (panel: PanelKey) => void
  addBelow: (type: BlockType) => void
  duplicate: () => void
  convert: () => void
  remove: () => void
}

function blockTitle(block: Block) {
  const label = BLOCK_TYPE_LABELS[block.type]
  if (block.type === 'header' && block.title) return `${label} · ${block.title}`
  if ((block.type === 'news' || block.type === 'schedule') && block.title) return `${label} · ${block.title}`
  if (block.type === 'roster' && block.label) return `${label} · ${block.label}`
  return label
}

export function PanelForm({
  panel,
  blocks,
  fill,
  issueCount,
  openId,
  onToggle,
  onAdd,
  actionsFor,
  rosterDate,
  imageFolder,
}: {
  panel: PanelKey
  blocks: Block[]
  fill: number
  issueCount: number
  openId: string | null
  onToggle: (id: string) => void
  onAdd: (type: BlockType) => void
  actionsFor: (block: Block) => BlockActions
  rosterDate?: string
  imageFolder: string
}) {
  const visible = blocks.filter((b) => b.type !== 'reserved')
  const flows = visible.filter((b) => !b.frame)
  const over = fill > 100
  return (
    <section aria-label={PANEL_LABELS[panel]} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-lg font-bold">{PANEL_LABELS[panel]}</h2>
        <span
          className={cn('text-base', over || issueCount ? 'text-destructive font-semibold' : 'text-muted-foreground')}
        >
          {over ? '넘쳐요' : issueCount ? `확인할 칸 ${issueCount}개` : fill > 95 ? '꽉 찼어요' : `${fill}% 찼어요`}
        </span>
      </div>
      {visible.map((block) => (
        <BlockCard
          key={block.id}
          block={block}
          panel={panel}
          first={flows[0]?.id === block.id}
          last={flows.at(-1)?.id === block.id}
          open={openId === block.id}
          onToggle={() => onToggle(block.id)}
          actions={actionsFor(block)}
          rosterDate={rosterDate}
          imageFolder={imageFolder}
        />
      ))}
      <AddBlockMenu
        onPick={onAdd}
        trigger={
          <Button
            variant="outline"
            className="text-muted-foreground h-12 rounded-2xl border-2 border-dashed bg-transparent text-base font-semibold shadow-none"
          >
            <Plus /> {PANEL_LABELS[panel]}에 블록 추가
          </Button>
        }
      />
    </section>
  )
}

function BlockCard({
  block,
  panel,
  first,
  last,
  open,
  onToggle,
  actions,
  rosterDate,
  imageFolder,
}: {
  block: Block
  panel: PanelKey
  first: boolean
  last: boolean
  open: boolean
  onToggle: () => void
  actions: BlockActions
  rosterDate?: string
  imageFolder: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const fixed = !!block.frame

  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [open])

  return (
    <div ref={ref} data-form-block={block.id} className={cn('card scroll-mt-4', open && 'ring-primary/40 ring-2')}>
      <div className="flex items-center gap-1 py-1 pr-1 pl-3">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex h-11 min-w-0 flex-1 items-center gap-2 text-left text-base font-semibold"
        >
          <span className="truncate">{blockTitle(block)}</span>
          {fixed && (
            <span className="text-muted-foreground bg-muted flex shrink-0 items-center gap-1 rounded-full px-2 text-base font-medium">
              <Pin className="size-4" /> 고정 위치
            </span>
          )}
          {open ? (
            <ChevronUp className="text-muted-foreground size-5 shrink-0" />
          ) : (
            <ChevronDown className="text-muted-foreground size-5 shrink-0" />
          )}
        </button>
        {!fixed && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label="위로"
              disabled={first}
              onClick={() => actions.shift(-1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label="아래로"
              disabled={last}
              onClick={() => actions.shift(1)}
            >
              <ArrowDown />
            </Button>
          </>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11" aria-label="블록 메뉴">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="min-h-11 text-base">아래에 블록 추가</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
                {(['text', 'order', 'scripture', 'roster', 'news', 'header', 'schedule', 'image'] as const).map(
                  (type) => (
                    <DropdownMenuItem key={type} onSelect={() => actions.addBelow(type)}>
                      {BLOCK_TYPE_LABELS[type]}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="min-h-11 text-base">다른 면으로 옮기기</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
                {PANEL_KEYS.filter((key) => key !== panel).map((key) => (
                  <DropdownMenuItem key={key} onSelect={() => actions.moveTo(key)}>
                    {PANEL_LABELS[key]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem onSelect={actions.duplicate}>복제</DropdownMenuItem>
            {canConvertToText(block) && (
              <DropdownMenuItem onSelect={actions.convert}>자유 텍스트로 바꾸기</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={actions.remove}>
              삭제
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {open ? (
        <div className="px-3 pb-3">
          <BlockEditor block={block} onChange={actions.change} rosterDate={rosterDate} imageFolder={imageFolder} />
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          className="block w-full px-4 pb-3 text-left"
          aria-label={`${BLOCK_TYPE_LABELS[block.type]} 고치기`}
        >
          <SheetRoot
            variant="screen"
            className="pointer-events-none max-h-40 overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)] text-base"
          >
            <BlockView block={block} />
          </SheetRoot>
        </button>
      )}
    </div>
  )
}
