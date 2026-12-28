import { MoreHorizontal, Pin, Plus } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { canConvertToText } from '@/entities/bulletin/model/convert'
import {
  BLOCK_TYPE_LABELS,
  type Block,
  type BlockType,
  PANEL_KEYS,
  PANEL_LABELS,
  SIDES,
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

import { AddBlockMenu } from './add-block-menu'
import { DragHandle, SortableList, sortableStyle, useSortableItem } from './sortable'
import { BlockEditor } from './editors/block-editor'

export type BlockActions = {
  change: (block: Block) => void
  shift: (delta: -1 | 1) => void
  moveTo: (panel: PanelKey) => void
  addBelow: (type: BlockType) => void
  duplicate: () => void
  convert: () => void
  switchOrderKind: () => void
  remove: () => void
}

const FORM_TITLES: Partial<Record<BlockType, string>> = {
  header: '예배 제목과 시간',
  order: '예배 순서',
  text: '자유 서식',
}

const FORM_HINTS: Partial<Record<BlockType, string>> = {
  cover: '표지에 찍을 날짜와 호수예요.',
  header: '면 맨 위에 크게 찍혀요.',
  order: '끌어서 순서를 바꾸고, 기립은 눌러서 켜고 꺼요.',
  text: '글을 자유롭게 쓰고 꾸며요.',
  news: '한 칸에 소식 하나씩 적어요.',
  schedule: '예배 이름, 시간, 장소를 적어요.',
  roster: '섬김표나 봉사표에서 불러와요.',
  scripture: '붙여 넣으면 절 번호로 나눠요.',
  image: '약도, 포스터, 사진을 넣어요.',
}

const STACKED = new Set<BlockType>(['order', 'text', 'roster'])

function canSwitchKind(block: Block, panel: PanelKey) {
  return block.type === 'order' || (block.type === 'text' && (panel === 'day' || panel === 'pm'))
}

export type FormFocus = { id: string; at: number } | null

function sideOfPanel(panel: PanelKey) {
  return SIDES.find((x) => (x.panels as readonly PanelKey[]).includes(panel))?.key
}

function sideLabel(panel: PanelKey) {
  const side = SIDES.find((x) => (x.panels as readonly PanelKey[]).includes(panel))
  return side?.label ?? ''
}

export function PanelForm({
  panel,
  blocks,
  fill,
  issueCount,
  focus,
  onAdd,
  onReorder,
  actionsFor,
  rosterDate,
  imageFolder,
}: {
  panel: PanelKey
  blocks: Block[]
  fill: number
  issueCount: number
  focus: FormFocus
  onAdd: (type: BlockType) => void
  onReorder: (activeId: string, overId: string) => void
  actionsFor: (block: Block) => BlockActions
  rosterDate?: string
  imageFolder: string
}) {
  const visible = blocks.filter((b) => b.type !== 'reserved')
  const flows = visible.filter((b) => !b.frame)
  const over = fill > 100
  return (
    <section aria-label={PANEL_LABELS[panel]} className="flex flex-col">
      <div
        className={cn(
          'sticky top-0 z-20 -mx-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-5 lg:-mx-10 lg:px-10',
          sideOfPanel(panel) === 'outside' ? 'bg-amber-50' : 'bg-sky-50',
        )}
      >
        <h2 className="text-3xl font-extrabold tracking-tight">{PANEL_LABELS[panel]}</h2>
        <span
          className={cn(
            'rounded-md px-2 py-0.5 text-base font-semibold',
            sideOfPanel(panel) === 'outside' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900',
          )}
        >
          {sideLabel(panel)}
        </span>
        {(over || issueCount > 0) && (
          <span className="text-destructive ml-auto text-base font-semibold">
            {over ? '인쇄면이 넘쳐요' : `확인할 칸 ${issueCount}개`}
          </span>
        )}
      </div>
      <div className="flex flex-col [&>section]:border-b [&>section]:border-neutral-200 [&>section]:py-8">
        <SortableList ids={visible.map((b) => b.id)} onMove={(from, to) => onReorder(visible[from].id, visible[to].id)}>
          {visible.map((block) => (
            <BlockSection
              key={block.id}
              block={block}
              panel={panel}
              first={flows[0]?.id === block.id}
              last={flows.at(-1)?.id === block.id}
              focusAt={focus?.id === block.id ? focus.at : 0}
              actions={actionsFor(block)}
              rosterDate={rosterDate}
              imageFolder={imageFolder}
            />
          ))}
        </SortableList>
      </div>
      <AddBlockMenu
        onPick={onAdd}
        trigger={
          <Button
            variant="outline"
            className="text-muted-foreground mt-8 h-11 rounded-lg border-dashed border-neutral-300 bg-transparent text-base font-semibold shadow-none"
          >
            <Plus /> {PANEL_LABELS[panel]}에 항목 추가
          </Button>
        }
      />
    </section>
  )
}

function BlockSection({
  block,
  panel,
  first,
  last,
  focusAt,
  actions,
  rosterDate,
  imageFolder,
}: {
  block: Block
  panel: PanelKey
  first: boolean
  last: boolean
  focusAt: number
  actions: BlockActions
  rosterDate?: string
  imageFolder: string
}) {
  const ref = useRef<HTMLElement | null>(null)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortableItem(
    block.id,
    !!block.frame,
  )
  const fixed = !!block.frame
  const switchable = canSwitchKind(block, panel)
  const title = switchable ? '예배 순서' : (FORM_TITLES[block.type] ?? BLOCK_TYPE_LABELS[block.type])

  useEffect(() => {
    if (!focusAt) return
    const el = ref.current
    if (!el) return
    el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    el.animate([{ boxShadow: '0 0 0 3px var(--color-primary)' }, { boxShadow: '0 0 0 3px transparent' }], {
      duration: 1400,
      easing: 'ease-out',
    })
  }, [focusAt])

  return (
    <section
      ref={(node) => {
        ref.current = node
        setNodeRef(node)
      }}
      style={sortableStyle(transform, transition)}
      aria-label={title}
      data-form-block={block.id}
      className={cn('@container relative scroll-mt-32', isDragging && 'bg-background z-10 rounded-2xl shadow-xl')}
    >
      <div className={cn('grid gap-x-8 gap-y-5', !STACKED.has(block.type) && '@xl:grid-cols-[14rem_minmax(0,1fr)]')}>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-h-11 items-center gap-1">
            <h3 className="min-w-0 flex-1 text-lg font-bold">{title}</h3>
            {switchable && (
              <div
                role="tablist"
                aria-label="입력 방식"
                className="mr-1 flex overflow-hidden rounded-lg border border-neutral-300"
              >
                {(
                  [
                    ['order', '순서표'],
                    ['text', '자유 서식'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={block.type === key}
                    onClick={() => key !== block.type && actions.switchOrderKind()}
                    className={cn(
                      'h-11 px-3 text-base font-semibold transition-colors',
                      block.type === key
                        ? 'bg-neutral-900 text-white'
                        : 'text-muted-foreground hover:bg-muted bg-white',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`${title} 메뉴`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base"
              >
                {!fixed && (
                  <>
                    <DropdownMenuItem disabled={first} onSelect={() => actions.shift(-1)}>
                      위로 옮기기
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={last} onSelect={() => actions.shift(1)}>
                      아래로 옮기기
                    </DropdownMenuItem>
                  </>
                )}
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
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="min-h-11 text-base">아래에 항목 추가</DropdownMenuSubTrigger>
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
                <DropdownMenuItem onSelect={actions.duplicate}>복제</DropdownMenuItem>
                {canConvertToText(block) && block.type !== 'order' && (
                  <DropdownMenuItem onSelect={actions.convert}>자유 텍스트로 바꾸기</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={actions.remove}>
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {!fixed && <DragHandle ref={setActivatorNodeRef} label={title} {...attributes} {...listeners} />}
          </div>
          {FORM_HINTS[block.type] && <p className="text-muted-foreground text-base">{FORM_HINTS[block.type]}</p>}
          {fixed && (
            <span className="text-muted-foreground flex items-center gap-1 text-base">
              <Pin className="size-4" /> 고정 위치
            </span>
          )}
        </div>
        <div className="@container min-w-0 @xl:pt-1">
          <BlockEditor block={block} onChange={actions.change} rosterDate={rosterDate} imageFolder={imageFolder} />
        </div>
      </div>
    </section>
  )
}
