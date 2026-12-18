import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, Lock, MoreHorizontal } from 'lucide-react'

import { BLOCK_TYPE_LABELS, PANEL_KEYS, PANEL_LABELS, type Block, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { BlockView, SheetRoot } from '@/widgets/bulletin-sheet'

import { BlockEditor } from './editors/block-editor'

export type BlockActions = {
  onChange: (block: Block) => void
  onShift: (delta: -1 | 1) => void
  onMoveTo: (panel: PanelKey) => void
  onDuplicate: () => void
  onRemove: () => void
  onAddBelow: () => void
}

export function BlockCard({
  block,
  panel,
  index,
  count,
  locked = false,
  open,
  onToggle,
  actions,
  bulletinDate,
}: {
  block: Block
  panel: PanelKey
  index: number
  count: number
  locked?: boolean
  open: boolean
  onToggle: () => void
  actions: BlockActions
  bulletinDate: string
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    data: { panel },
    disabled: locked,
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('card group relative transition-shadow', open && 'ring-ring/40 ring-2', isDragging && 'opacity-40')}
    >
      <div className="flex items-center gap-1 px-1.5 pt-1">
        {locked ? (
          <span
            className="text-muted-foreground flex size-11 items-center justify-center"
            title="위치는 템플릿에서 정해요"
          >
            <Lock className="size-4" />
          </span>
        ) : (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className="text-muted-foreground hover:bg-accent flex size-11 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing"
            aria-label="끌어서 옮기기"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-5 max-md:size-6" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggle}
          className="flex h-11 flex-1 items-center gap-2 text-left text-base font-semibold"
        >
          {BLOCK_TYPE_LABELS[block.type]}
          {open ? (
            <ChevronUp className="text-muted-foreground size-4" />
          ) : (
            <ChevronDown className="text-muted-foreground size-4" />
          )}
        </button>
        {!locked && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11" aria-label="블록 메뉴">
                <MoreHorizontal className="size-5 max-md:size-6" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base"
            >
              <DropdownMenuItem disabled={index === 0} onSelect={() => actions.onShift(-1)}>
                위로
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === count - 1} onSelect={() => actions.onShift(1)}>
                아래로
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="min-h-11 text-base">다른 면으로 옮기기</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="[&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
                  {PANEL_KEYS.filter((key) => key !== panel).map((key) => (
                    <DropdownMenuItem key={key} onSelect={() => actions.onMoveTo(key)}>
                      {PANEL_LABELS[key]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onSelect={actions.onAddBelow}>아래에 블록 추가</DropdownMenuItem>
              <DropdownMenuItem onSelect={actions.onDuplicate}>복제</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={actions.onRemove}>
                삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {open ? (
        <div className="p-3">
          <BlockEditor block={block} onChange={actions.onChange} bulletinDate={bulletinDate} />
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          className="block w-full px-4 py-2 text-left"
          aria-label={`${BLOCK_TYPE_LABELS[block.type]} 편집`}
        >
          <SheetRoot
            variant="screen"
            className="pointer-events-none max-h-72 overflow-hidden [mask-image:linear-gradient(to_bottom,black_80%,transparent)] text-base"
          >
            <BlockView block={block} />
          </SheetRoot>
        </button>
      )}
    </div>
  )
}

export function BlockCardOverlay({ block }: { block: Block }) {
  return (
    <div className="bg-card w-80 rounded-[20px] p-3 shadow-xl">
      <div className="text-base font-semibold">{BLOCK_TYPE_LABELS[block.type]}</div>
    </div>
  )
}
