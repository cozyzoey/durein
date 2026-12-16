
import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { ArrowLeft, Eye, Redo2, Undo2 } from 'lucide-react'
import { AppLink } from '@/shared/ui/app-link'
import { type ReactNode, useEffect, useState } from 'react'

import {
  createBlock,
  duplicateBlock,
  findBlock,
  insertBlock,
  moveBlock,
  removeBlock,
  setScale,
  shiftBlock,
  updateBlock,
} from '@/entities/bulletin/model/doc'
import { longKoreanDate } from '@/entities/bulletin/model/issue'
import {
  type Block,
  type BlockType,
  type BulletinDoc,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
  SIDES,
} from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { PanelView, SheetRoot, sheetClasses } from '@/widgets/bulletin-sheet'

import { type SaveState, useAutosave } from '../model/use-autosave'
import { useDocHistory } from '../model/use-doc-history'
import { usePanelFill } from '../model/use-panel-fill'
import { type BlockActions, BlockCardOverlay } from './block-card'
import { PanelColumn } from './panel-column'
import { PreviewDialog } from './preview-dialog'

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '자동 저장됨',
  dirty: '저장 대기',
  saving: '저장 중',
  error: '저장 실패, 다시 시도해요',
  conflict: '다른 곳에서 먼저 저장했어요. 새로고침하세요',
}

export type EditorToolbarContext = { flush: () => Promise<void>; saveState: SaveState; doc: BulletinDoc }

const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args)
  return within.length > 0 ? within : rectIntersection(args)
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

export function BulletinEditor({
  bulletinId,
  date,
  issue,
  initialDoc,
  initialRevision,
  toolbar,
}: {
  bulletinId: string
  date: string
  issue: string
  initialDoc: BulletinDoc
  initialRevision: number
  toolbar?: (ctx: EditorToolbarContext) => ReactNode
}) {
  const { doc, setDoc, undo, redo } = useDocHistory(initialDoc)
  const { state: saveState, flush } = useAutosave(bulletinId, doc, initialRevision)
  const { fill, register } = usePanelFill(doc)
  const [sideIndex, setSideIndex] = useState(1)
  const [mobilePanel, setMobilePanel] = useState<PanelKey>('day')
  const [openId, setOpenId] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void flush()
        return
      }
      if (isTyping(event.target)) return
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (!mod && !event.altKey && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        setPreview((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flush, undo, redo])

  function selectSide(index: number) {
    setSideIndex(index)
    setMobilePanel(SIDES[index].panels[0])
  }

  function selectPanel(panel: PanelKey) {
    setMobilePanel(panel)
    setSideIndex(SIDES.findIndex((side) => (side.panels as readonly PanelKey[]).includes(panel)))
  }

  function actionsFor(block: Block): BlockActions {
    return {
      onChange: (next) => setDoc((d) => updateBlock(d, next), true),
      onShift: (delta) => setDoc((d) => shiftBlock(d, block.id, delta)),
      onMoveTo: (panel) => {
        setDoc((d) => moveBlock(d, block.id, { panel, index: d.panels[panel].length }))
        selectPanel(panel)
      },
      onDuplicate: () => setDoc((d) => duplicateBlock(d, block.id)),
      onRemove: () => setDoc((d) => removeBlock(d, block.id)),
      onAddBelow: () => {
        const created = createBlock('text')
        setDoc((d) => {
          const found = findBlock(d, block.id)
          return found ? insertBlock(d, found.panel, found.index + 1, created) : d
        })
        setOpenId(created.id)
      },
    }
  }

  function handleAdd(panel: PanelKey, index: number, type: BlockType) {
    const created = createBlock(type)
    setDoc((d) => insertBlock(d, panel, index, created))
    setOpenId(created.id)
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
    setOpenId(null)
  }

  function handleDragOver(event: DragOverEvent) {
    const overId = event.over ? String(event.over.id) : ''
    if (overId.startsWith('tab:side:')) {
      const index = SIDES.findIndex((side) => side.key === overId.slice(9))
      if (index >= 0 && index !== sideIndex) selectSide(index)
    }
    if (overId.startsWith('tab:panel:')) {
      const panel = overId.slice(10) as PanelKey
      if (panel !== mobilePanel) selectPanel(panel)
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const { active, over } = event
    if (!over) return
    const activeKey = String(active.id)
    const overId = String(over.id)
    if (overId === activeKey) return
    const sortable = over.data.current?.sortable as { containerId: PanelKey; index: number } | undefined
    if (sortable) {
      setDoc((d) => moveBlock(d, activeKey, { panel: sortable.containerId, index: sortable.index }))
      return
    }
    let panel: PanelKey | null = null
    if (overId.startsWith('panel:')) panel = overId.slice(6) as PanelKey
    if (overId.startsWith('tab:panel:')) panel = overId.slice(10) as PanelKey
    if (overId.startsWith('tab:side:')) panel = SIDES.find((side) => side.key === overId.slice(9))?.panels[0] ?? null
    if (panel) {
      const target = panel
      setDoc((d) => moveBlock(d, activeKey, { panel: target, index: d.panels[target].length }))
    }
  }

  const activeBlock = activeId ? findBlock(doc, activeId)?.block : null
  const currentSide = SIDES[sideIndex]

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b bg-background/95 px-3 py-2 backdrop-blur lg:px-6">
        <Button asChild variant="ghost" size="icon" className="size-11" aria-label="주보 목록">
          <AppLink href="/bulletins">
            <ArrowLeft />
          </AppLink>
        </Button>
        <div className="mr-auto min-w-0">
          <div className="truncate text-lg font-bold">{longKoreanDate(date)} 주보</div>
          <div className={cn('text-sm', saveState === 'conflict' || saveState === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
            {issue}호 · {SAVE_LABELS[saveState]}
          </div>
        </div>
        <div className="hidden items-center md:flex">
          <Button variant="ghost" size="icon" className="size-11" onClick={undo} aria-label="되돌리기">
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon" className="size-11" onClick={redo} aria-label="다시 하기">
            <Redo2 />
          </Button>
        </div>
        <Button variant="outline" className="h-11 text-base" onClick={() => setPreview(true)}>
          <Eye /> 미리보기
          <kbd className="ml-1 hidden rounded border px-1.5 text-xs text-muted-foreground lg:inline">P</kbd>
        </Button>
        {toolbar?.({ flush, saveState, doc })}
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="sticky top-[61px] z-20 border-b bg-background/95 px-3 py-2 backdrop-blur lg:px-6">
          <div role="tablist" aria-label="면" className="hidden gap-2 md:flex">
            {SIDES.map((side, index) => (
              <TabButton
                key={side.key}
                id={`tab:side:${side.key}`}
                active={index === sideIndex}
                warn={side.panels.some((p) => fill[p] > 100)}
                onClick={() => selectSide(index)}
              >
                <span className="font-semibold">{side.label}</span>
                <span className={index === sideIndex ? 'text-primary-foreground/80' : 'text-muted-foreground'}>
                  {side.panels.map((p) => PANEL_LABELS[p]).join(' | ')}
                </span>
              </TabButton>
            ))}
          </div>
          <div role="tablist" aria-label="쪽" className="flex gap-1 overflow-x-auto md:hidden">
            {(['cover', 'day', 'pm', 'notice'] as PanelKey[]).map((panel) => (
              <TabButton
                key={panel}
                id={`tab:panel:${panel}`}
                active={panel === mobilePanel}
                warn={fill[panel] > 100}
                onClick={() => selectPanel(panel)}
              >
                {PANEL_LABELS[panel]}
              </TabButton>
            ))}
          </div>
        </div>

        <div className="flex flex-1 gap-4 p-3 lg:p-6">
          {PANEL_KEYS.map((panel) => {
            const onDesktop = (currentSide.panels as readonly PanelKey[]).includes(panel)
            const order = currentSide.panels.indexOf(panel as never)
            return (
              <div
                key={panel}
                className={cn(
                  'min-w-0 flex-1 flex-col',
                  panel === mobilePanel ? 'flex' : 'hidden',
                  onDesktop ? 'md:flex' : 'md:hidden',
                )}
                style={{ order }}
              >
                <PanelColumn
                  panel={panel}
                  blocks={doc.panels[panel]}
                  fill={fill[panel]}
                  scale={doc.scale[panel]}
                  openId={openId}
                  setOpenId={setOpenId}
                  onScale={(value) => setDoc((d) => setScale(d, panel, value))}
                  onAdd={(index, type) => handleAdd(panel, index, type)}
                  actionsFor={actionsFor}
                  bulletinDate={date}
                />
              </div>
            )
          })}
        </div>
        <DragOverlay>{activeBlock ? <BlockCardOverlay block={activeBlock} /> : null}</DragOverlay>
      </DndContext>

      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px] opacity-0">
        <SheetRoot variant="print" className={sheetClasses.measuring}>
          <div className="flex flex-col">
            {PANEL_KEYS.map((panel) => (
              <PanelView key={panel} panelRef={register(panel)} blocks={doc.panels[panel]} scale={doc.scale[panel]} />
            ))}
          </div>
        </SheetRoot>
      </div>

      <PreviewDialog open={preview} onOpenChange={setPreview} doc={doc} printHref={`/print/draft/${bulletinId}`} />
    </div>
  )
}

function TabButton({
  id,
  active,
  warn,
  onClick,
  children,
}: {
  id: string
  active: boolean
  warn: boolean
  onClick: () => void
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <button
      ref={setNodeRef}
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-base',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-background',
        warn && !active && 'border-destructive text-destructive',
        warn && active && 'ring-2 ring-destructive ring-offset-1',
        isOver && 'ring-2 ring-ring',
      )}
    >
      {children}
      {warn && <span className="sr-only">넘침</span>}
    </button>
  )
}
