import { MoreHorizontal, Pin, Plus } from 'lucide-react'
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
import { ChoiceTabs } from '@durein/ui/choice-tabs'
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

function canSwitchKind(block: Block, panel: PanelKey) {
  return block.type === 'order' || (block.type === 'text' && (panel === 'day' || panel === 'pm'))
}

function blockDetail(block: Block) {
  if (block.type === 'news' || block.type === 'schedule') return block.title
  if (block.type === 'roster') return block.label
  return ''
}

export type FormFocus = { id: string; at: number } | null

export function PanelForm({
  panel,
  blocks,
  fill,
  issueCount,
  focus,
  onAdd,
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
  actionsFor: (block: Block) => BlockActions
  rosterDate?: string
  imageFolder: string
}) {
  const visible = blocks.filter((b) => b.type !== 'reserved')
  const flows = visible.filter((b) => !b.frame)
  const over = fill > 100
  return (
    <section aria-label={PANEL_LABELS[panel]} className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-xl font-bold">{PANEL_LABELS[panel]}</h2>
        <span
          className={cn('text-base', over || issueCount ? 'text-destructive font-semibold' : 'text-muted-foreground')}
        >
          {over ? '인쇄면이 넘쳐요' : issueCount ? `확인할 칸 ${issueCount}개` : `인쇄면 ${fill}% 사용`}
        </span>
      </div>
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
      <AddBlockMenu
        onPick={onAdd}
        trigger={
          <Button
            variant="outline"
            className="text-muted-foreground h-12 rounded-2xl border-2 border-dashed bg-transparent text-base font-semibold shadow-none"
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
  const ref = useRef<HTMLElement>(null)
  const fixed = !!block.frame
  const switchable = canSwitchKind(block, panel)
  const title = switchable ? '예배 순서' : (FORM_TITLES[block.type] ?? BLOCK_TYPE_LABELS[block.type])
  const detail = blockDetail(block)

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
      ref={ref}
      aria-label={title}
      data-form-block={block.id}
      className="card @container scroll-mt-20 p-4 sm:p-5"
    >
      <header className="mb-4 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="truncate text-lg font-bold">{title}</h3>
          {(detail || fixed) && (
            <span className="text-muted-foreground flex items-center gap-1.5 text-base">
              {detail}
              {fixed && (
                <>
                  {detail && <span aria-hidden>·</span>}
                  <Pin className="size-4" /> 고정 위치
                </>
              )}
            </span>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`${title} 메뉴`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:text-base">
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
      </header>
      {switchable && (
        <ChoiceTabs
          className="mb-5"
          items={[
            { key: 'order', label: '순서표' },
            { key: 'text', label: '자유 서식' },
          ]}
          value={block.type === 'order' ? 'order' : 'text'}
          onChange={(key) => key !== block.type && actions.switchOrderKind()}
        />
      )}
      <BlockEditor block={block} onChange={actions.change} rosterDate={rosterDate} imageFolder={imageFolder} />
    </section>
  )
}
