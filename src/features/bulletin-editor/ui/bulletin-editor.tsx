import { ArrowLeft, FileDown, GripVertical, Image, MousePointer2, Plus, Redo2, Table2, Type, Undo2 } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { toTextBlock } from '@/entities/bulletin/model/convert'
import { createBlock, duplicateBlock, findBlock, insertBlock, removeBlock, updateBlock } from '@/entities/bulletin/model/doc'
import { newId } from '@/entities/bulletin/model/ids'
import {
  clampFrame,
  fitContentWidth,
  marginsOf,
  PANEL_H,
  PANEL_W,
  pinToBottom,
  setFont,
  setFrame,
} from '@/entities/bulletin/model/layout'
import {
  type Block,
  type BulletinDoc,
  type Frame,
  PANEL_KEYS,
  PANEL_LABELS,
  type PanelKey,
  type RichNode,
  SIDES,
} from '@/entities/bulletin/model/types'
import { useHistory } from '@/shared/lib/use-history'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui/app-link'
import { Button } from '@/shared/ui/button'
import { MM } from '@/shared/ui/scaled-box'
import {
  type MeasuredBlock,
  measureBlocks,
  PanelView,
  SheetRoot,
  sheetClasses,
  usePanelFill,
} from '@/widgets/bulletin-sheet'

import { loadRosterRows } from '../api/load-roster'
import { pickImageFile, uploadImage } from '../api/upload-image'
import { flowDrop, isFlow, moveTo } from '../model/flow-drop'
import { insertImage, insertTable } from '../model/rich-commands'
import { type SaveDoc, type SaveState, useAutosave } from '../model/use-autosave'
import { BlockBar } from './block-bar'
import { EditorPanel, type Tool } from './editor-panel'
import { focusField } from './inline-field'
import { type InsertKey, InsertMenu } from './insert-menu'
import { PaperMenu } from './paper-menu'
import type { SlashRequest } from './rich-block'
import s from './editor.module.css'

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '자동 저장됨',
  dirty: '저장 대기',
  saving: '저장 중',
  error: '저장 실패, 다시 시도해요',
  conflict: '다른 곳에서 먼저 저장했어요. 새로고침하세요',
}

const TOOLS: { key: Tool; label: string; hint: string; icon: ReactNode }[] = [
  { key: 'select', label: '선택', hint: '선택 (V)', icon: <MousePointer2 /> },
  { key: 'text', label: '글상자', hint: '면 위에 끌어 글상자 그리기 (T)', icon: <Type /> },
  { key: 'image', label: '이미지', hint: '면 위에 끌어 이미지 틀 그리기', icon: <Image /> },
  { key: 'table', label: '표', hint: '면 위에 끌어 표 그리기', icon: <Table2 /> },
]

const ZOOMS = [
  { value: 'fit', label: '화면 맞춤' },
  { value: '1', label: '실제 크기' },
  { value: '1.25', label: '125%' },
  { value: '1.5', label: '150%' },
] as const

const SPREAD_W = PANEL_W * 2 * MM
const SPREAD_H = PANEL_H * MM

export type EditorToolbarContext = {
  flush: () => Promise<void>
  saveState: SaveState
  doc: BulletinDoc
  replaceDoc: (doc: BulletinDoc) => void
}

type Rects = Record<PanelKey, Record<string, MeasuredBlock>>
type Menu = { at: DOMRect; inline: SlashRequest['editor'] | null; after: string | null; panel: PanelKey }
type FlowDrag = { id: string; x: number; y: number; moved: boolean; target: { panel: PanelKey; index: number; lineY: number } | null }

const EMPTY_RECTS: Rects = { notice: {}, cover: {}, day: {}, pm: {} }

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

function emptyRich(): RichNode {
  return { type: 'doc', content: [{ type: 'paragraph' }] }
}

function tableRich(rows = 3, cols = 3): RichNode {
  return {
    type: 'doc',
    content: [
      {
        type: 'table',
        attrs: { lines: 'grid', box: 'none' },
        content: Array.from({ length: rows }, () => ({
          type: 'tableRow',
          content: Array.from({ length: cols }, () => ({
            type: 'tableCell',
            attrs: { colspan: 1, rowspan: 1, colwidth: null },
            content: [{ type: 'paragraph' }],
          })),
        })),
      },
    ],
  }
}

function newBlock(key: InsertKey): Block | null {
  if (key === 'text') return { id: newId(), type: 'text', content: emptyRich(), boxed: false }
  if (key.startsWith('inline-')) return null
  return createBlock(key as Block['type'])
}

function panelOf(doc: BulletinDoc, id: string) {
  return findBlock(doc, id)?.panel ?? null
}

export function BulletinEditor({
  title,
  subtitle,
  backHref,
  initialDoc,
  save,
  imageFolder,
  rosterDate,
  printHref,
  toolbar,
}: {
  title: string
  subtitle: string
  backHref: string
  initialDoc: BulletinDoc
  save: SaveDoc
  imageFolder: string
  rosterDate?: string
  printHref?: string
  toolbar?: (ctx: EditorToolbarContext) => ReactNode
}) {
  const { value: doc, set: setDoc, undo, redo } = useHistory(initialDoc)
  const { state: saveState, flush } = useAutosave(doc, save)
  const { fill, issues, register } = usePanelFill(doc)
  const [sideIndex, setSideIndex] = useState(1)
  const [tool, setTool] = useState<Tool>('select')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [drag, setDrag] = useState<FlowDrag | null>(null)
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]['value']>('fit')
  const [fitScale, setFitScale] = useState(1)
  const [rects, setRects] = useState<Rects>(EMPTY_RECTS)
  const [rosterLoading, setRosterLoading] = useState(false)
  const [pressing, setPressing] = useState(false)
  const [, setTick] = useState(0)
  const panelEls = useRef<Partial<Record<PanelKey, HTMLDivElement | null>>>({})
  const surfaceEls = useRef<Partial<Record<PanelKey, HTMLDivElement | null>>>({})
  const stage = useRef<HTMLDivElement>(null)
  const focusAfter = useRef<string | null>(null)
  const side = SIDES[sideIndex]
  const margins = marginsOf(doc)
  const scale = zoom === 'fit' ? fitScale : Number(zoom)

  useLayoutEffect(() => {
    let cancelled = false
    function measure() {
      if (cancelled) return
      const next: Rects = { notice: {}, cover: {}, day: {}, pm: {} }
      for (const key of PANEL_KEYS) {
        const el = panelEls.current[key]
        if (el) next[key] = measureBlocks(el)
      }
      setRects(next)
    }
    measure()
    document.fonts?.ready.then(measure)
    return () => {
      cancelled = true
    }
  }, [doc, sideIndex, scale])

  useEffect(() => {
    function fit() {
      const width = (stage.current?.clientWidth ?? window.innerWidth) - 160
      const height = window.innerHeight - 64 - 120
      setFitScale(Math.max(0.6, Math.min(2, width / SPREAD_W, height / SPREAD_H)))
    }
    fit()
    let frame = 0
    function onMove() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setTick((t) => t + 1))
    }
    window.addEventListener('resize', fit)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [])

  useEffect(() => {
    const id = focusAfter.current
    if (!id) return
    focusAfter.current = null
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-editor-surface] [data-block="${id}"] [contenteditable="true"], [data-editor-surface] [data-block="${id}"] [contenteditable="plaintext-only"]`)
      if (!el) return
      if (el.dataset.field) focusField(el.dataset.field)
      else el.focus()
    })
  }, [doc])

  const select = useCallback((id: string | null) => {
    setSelectedId(id)
    if (id) setMenu(null)
  }, [])

  function update(id: string) {
    return (updater: (block: Block) => Block) =>
      setDoc((d) => {
        const found = findBlock(d, id)
        return found ? updateBlock(d, updater(found.block)) : d
      }, true)
  }

  function replaceDoc(next: BulletinDoc) {
    setDoc(() => next)
    setSelectedId(null)
  }

  function showPanel(panel: PanelKey) {
    const index = SIDES.findIndex((x) => (x.panels as readonly PanelKey[]).includes(panel))
    if (index >= 0) setSideIndex(index)
  }

  function insertAfter(block: Block, after: string | null, panel: PanelKey) {
    setDoc((d) => {
      const ref = after ? findBlock(d, after) : null
      if (ref?.block.frame) {
        const f = ref.block.frame
        const frame = clampFrame({ x: f.x, y: f.y + f.h + 2, w: f.w, h: block.type === 'image' ? 40 : 20, align: 'top' })
        return insertBlock(d, ref.panel, ref.index + 1, { ...block, frame })
      }
      if (ref) return insertBlock(d, ref.panel, ref.index + 1, block)
      const flows = d.panels[panel].filter(isFlow).length
      return insertBlock(d, panel, flows, block)
    })
    focusAfter.current = block.id
    if (block.type === 'image') {
      setSelectedId(block.id)
      void pickImage(block.id)
    }
  }

  function pick(key: InsertKey) {
    const current = menu
    setMenu(null)
    if (!current) return
    const editor = current.inline
    if (editor && key.startsWith('inline-')) {
      const chain = editor.chain().focus()
      if (key === 'inline-table') insertTable(editor)
      if (key === 'inline-h2') chain.toggleHeading({ level: 2 }).run()
      if (key === 'inline-h3') chain.toggleHeading({ level: 3 }).run()
      if (key === 'inline-ol') chain.toggleOrderedList().run()
      if (key === 'inline-ul') chain.toggleBulletList().run()
      if (key === 'inline-hr') chain.setHorizontalRule().run()
      if (key === 'inline-image')
        void (async () => {
          const file = await pickImageFile()
          if (!file) return
          try {
            insertImage(editor, await uploadImage(file, imageFolder))
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '이미지를 넣지 못했어요.')
          }
        })()
      return
    }
    const block = newBlock(key)
    if (block) insertAfter(block, current.after, current.panel)
  }

  async function pickImage(id: string) {
    const file = await pickImageFile()
    if (!file) return
    const pending = toast.loading('이미지를 올리는 중이에요')
    try {
      const src = await uploadImage(file, imageFolder)
      update(id)((b) => (b.type === 'image' ? { ...b, src } : b))
      toast.success('이미지를 넣었어요', { id: pending })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '이미지를 넣지 못했어요.', { id: pending })
    }
  }

  async function loadRoster(block: Block) {
    if (block.type !== 'roster' || !rosterDate) return
    const boardId = block.boardId ?? 'serving'
    setRosterLoading(true)
    try {
      const rows = await loadRosterRows(boardId, rosterDate)
      update(block.id)((b) => (b.type === 'roster' ? { ...b, rows: rows.map((row) => ({ id: newId(), ...row })) } : b))
      toast.success(`${boardId === 'serving' ? '섬김표' : '봉사표'}에서 ${rows.length}행을 채웠어요.`)
    } catch {
      toast.error('불러오지 못했어요.')
    } finally {
      setRosterLoading(false)
    }
  }

  function draw(panel: PanelKey, kind: Exclude<Tool, 'select'>, frame: Frame) {
    setTool('select')
    const block: Block =
      kind === 'image'
        ? { ...createBlock('image'), frame }
        : { id: newId(), type: 'text', content: kind === 'table' ? tableRich() : emptyRich(), boxed: false, frame }
    setDoc((d) => insertBlock(d, panel, d.panels[panel].length, block))
    setSelectedId(block.id)
    if (kind === 'image') void pickImage(block.id)
    else focusAfter.current = block.id
  }

  function toggleFrame(block: Block, panel: PanelKey) {
    if (block.frame) {
      setDoc((d) => setFrame(d, block.id, undefined))
      return
    }
    const rect = rects[panel][block.id]
    const frame = clampFrame({ x: rect?.x ?? margins.left, y: rect?.y ?? margins.top, w: rect?.w ?? 60, h: Math.max(rect?.h ?? 20, 8), align: 'top' })
    setDoc((d) => setFrame(d, block.id, frame))
  }

  function remove(id: string) {
    setDoc((d) => removeBlock(d, id))
    setSelectedId(null)
    toast('블록을 지웠어요', { action: { label: '되돌리기', onClick: undo } })
  }

  function duplicate(id: string) {
    setDoc((d) => duplicateBlock(d, id))
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 's') {
        event.preventDefault()
        void flush()
        return
      }
      if (isTyping(event.target)) return
      if (mod && (key === 'z' || key === 'y')) {
        event.preventDefault()
        if (key === 'y' || event.shiftKey) redo()
        else undo()
        return
      }
      if (event.key === 'Escape') {
        setSelectedId(null)
        setTool('select')
        return
      }
      if (!mod && !event.altKey) {
        if (key === 'v') setTool('select')
        if (key === 't') setTool('text')
      }
      if (!selectedId) return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        remove(selectedId)
        return
      }
      if (mod && key === 'd') {
        event.preventDefault()
        duplicate(selectedId)
        return
      }
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }
      const delta = arrows[event.key]
      const found = findBlock(doc, selectedId)
      const frame = found?.block.frame
      if (delta && frame) {
        event.preventDefault()
        const step = event.shiftKey ? 5 : 0.5
        setDoc((d) => setFrame(d, selectedId, { ...frame, x: frame.x + delta[0] * step, y: frame.y + delta[1] * step }), true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function screenRect(panel: PanelKey, id: string) {
    const surface = surfaceEls.current[panel]
    const rect = rects[panel][id]
    if (!surface || !rect) return null
    const box = surface.getBoundingClientRect()
    const ratio = box.width / PANEL_W
    return new DOMRect(box.left + rect.x * ratio, box.top + rect.y * ratio, rect.w * ratio, rect.h * ratio)
  }

  function startFlowDrag(event: ReactPointerEvent, id: string) {
    if (event.button !== 0) return
    event.preventDefault()
    ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
    setDrag({ id, x: event.clientX, y: event.clientY, moved: false, target: null })
  }

  function moveFlowDrag(event: ReactPointerEvent) {
    if (!drag) return
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return
    let target: FlowDrag['target'] = null
    for (const panel of side.panels) {
      const surface = surfaceEls.current[panel]
      if (!surface) continue
      const box = surface.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right) continue
      const y = (event.clientY - box.top) / (box.width / PANEL_W)
      target = { panel, ...flowDrop(doc.panels[panel], rects[panel], y, drag.id) }
    }
    setDrag({ ...drag, moved: true, target })
  }

  function endFlowDrag() {
    const current = drag
    setDrag(null)
    if (!current) return
    if (!current.moved) {
      select(selectedId === current.id ? null : current.id)
      return
    }
    if (current.target) {
      const { panel, index } = current.target
      setDoc((d) => moveTo(d, current.id, panel, index))
      setSelectedId(current.id)
    }
  }

  const selectedFound = selectedId ? findBlock(doc, selectedId) : null
  const selectedPanel = selectedFound && (side.panels as readonly PanelKey[]).includes(selectedFound.panel) ? selectedFound.panel : null
  const selectedAnchor = selectedFound && selectedPanel ? screenRect(selectedPanel, selectedFound.block.id) : null
  const gutterId = drag?.id ?? hoveredId ?? selectedId
  const gutterPanel = gutterId ? panelOf(doc, gutterId) : null
  const gutterBlock = gutterId ? findBlock(doc, gutterId)?.block : null
  const gutterRect =
    gutterId && gutterPanel && (side.panels as readonly PanelKey[]).includes(gutterPanel) && tool === 'select'
      ? screenRect(gutterPanel, gutterId)
      : null

  return (
    <div className="bg-canvas flex min-h-dvh flex-col">
      <header className="bg-canvas/90 sticky top-0 z-40 flex h-16 items-center gap-1.5 px-4 whitespace-nowrap backdrop-blur-md">
        <Button asChild variant="ghost" size="icon" className="press size-11 rounded-xl" aria-label="목록으로">
          <AppLink href={backHref}>
            <ArrowLeft className="size-6" />
          </AppLink>
        </Button>
        <div className="mr-2 min-w-0 leading-tight">
          <div className="truncate text-lg font-bold">{title}</div>
          <div
            className={cn(
              'truncate text-base',
              saveState === 'conflict' || saveState === 'error' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {subtitle} · {SAVE_LABELS[saveState]}
          </div>
        </div>
        <div role="tablist" aria-label="면" className="bg-card flex gap-1 rounded-2xl p-1 shadow-[0_1px_2px_rgb(25_31_40/0.08)]">
          {SIDES.map((x, index) => {
            const warn = x.panels.some((p) => fill[p] > 100 || Object.keys(issues[p]).length > 0)
            return (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={index === sideIndex}
                title={x.panels.map((p) => PANEL_LABELS[p]).join(' · ')}
                onClick={() => {
                  setSideIndex(index)
                  setSelectedId(null)
                }}
                className={cn(
                  'relative h-11 rounded-xl px-3.5 text-base font-bold',
                  index === sideIndex ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
                )}
              >
                {x.label}
                <span className={cn('ml-1.5 font-medium', index === sideIndex ? 'opacity-80' : 'text-muted-foreground')}>
                  {x.panels.map((p) => PANEL_LABELS[p]).join('·')}
                </span>
                {warn && <span aria-label="넘침" className="bg-destructive absolute top-1.5 right-1.5 size-2 rounded-full" />}
              </button>
            )
          })}
        </div>
        <div role="toolbar" aria-label="도구" className="bg-card ml-1 flex gap-0.5 rounded-2xl p-1 shadow-[0_1px_2px_rgb(25_31_40/0.08)]">
          {TOOLS.map((t) => (
            <button
              key={t.key}
              type="button"
              title={t.hint}
              aria-pressed={tool === t.key}
              onClick={() => {
                setTool(t.key)
                setSelectedId(null)
              }}
              className={cn(
                'flex h-11 items-center gap-1.5 rounded-xl px-3 text-base font-semibold [&_svg]:size-5',
                tool === t.key ? 'bg-foreground text-background' : 'hover:bg-accent',
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" className="size-11" onClick={undo} aria-label="되돌리기 (Ctrl+Z)" title="되돌리기 (Ctrl+Z)">
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon" className="size-11" onClick={redo} aria-label="다시 하기 (Ctrl+Shift+Z)" title="다시 하기">
          <Redo2 />
        </Button>
        <select
          aria-label="확대"
          value={zoom}
          onChange={(e) => setZoom(e.target.value as typeof zoom)}
          className="bg-secondary h-11 rounded-xl px-3 text-base font-semibold"
        >
          {ZOOMS.map((z) => (
            <option key={z.value} value={z.value}>
              {z.label}
            </option>
          ))}
        </select>
        <PaperMenu doc={doc} panels={side.panels} update={setDoc} />
        {printHref && (
          <Button asChild variant="secondary" className="press h-11 rounded-xl px-3.5 text-base">
            <a href={printHref} target="_blank" rel="noreferrer" onClick={() => void flush()}>
              <FileDown /> PDF
            </a>
          </Button>
        )}
        {toolbar?.({ flush, saveState, doc, replaceDoc })}
      </header>

      <main
        ref={stage}
        data-editor-surface
        className={cn('flex flex-1 flex-col items-center overflow-x-auto px-20 pt-6 pb-16', s.editing)}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement
          if (!target.closest('[data-block], [role="toolbar"], [role="listbox"], button')) setSelectedId(null)
        }}
        onPointerDownCapture={(event) => {
          if (event.button !== 0) return
          setPressing(true)
          window.addEventListener('pointerup', () => setPressing(false), { once: true })
        }}
        onFocus={(event) => {
          const target = event.target as HTMLElement
          const blockId = target.closest<HTMLElement>('[data-block]')?.dataset.block
          if (blockId && blockId !== selectedId && isTyping(target)) setSelectedId(null)
        }}
      >
        <div style={{ width: SPREAD_W * scale, height: SPREAD_H * scale }} className="shrink-0">
          <div className="flex" style={{ width: SPREAD_W, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {side.panels.map((panel) => (
              <div
                key={panel}
                ref={(el) => {
                  surfaceEls.current[panel] = el
                }}
                className={cn(panel === side.panels[1] && 'border-l border-dashed border-neutral-300')}
              >
                <EditorPanel
                  panel={panel}
                  blocks={doc.panels[panel]}
                  scale={doc.scale[panel]}
                  margins={margins}
                  rects={rects[panel]}
                  issues={issues[panel]}
                  overflow={fill[panel] > 100}
                  tool={tool}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  dropY={drag?.moved && drag.target?.panel === panel ? drag.target.lineY : null}
                  panelRef={(el) => {
                    panelEls.current[panel] = el
                  }}
                  onSelect={select}
                  onHover={(id) => !drag && setHoveredId(id)}
                  update={update}
                  onSlash={(id, request) => setMenu({ at: request.rect, inline: request.editor, after: id, panel })}
                  onCommitFrame={(id, frame) => setDoc((d) => setFrame(d, id, frame))}
                  onDraw={draw}
                  onPickImage={(id) => void pickImage(id)}
                  onAddFirst={(p, rect) => setMenu({ at: rect, inline: null, after: null, panel: p })}
                  imageFolder={imageFolder}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 gap-8" style={{ width: SPREAD_W * scale }}>
          {side.panels.map((panel) => (
            <PanelFoot key={panel} panel={panel} fill={fill[panel]} issueCount={Object.keys(issues[panel]).length} />
          ))}
        </div>
      </main>

      {gutterRect && gutterBlock && !menu && (
        <div
          className="fixed z-30 flex"
          style={{ left: gutterRect.left - 82, top: gutterRect.top - 4 }}
          onPointerEnter={() => setHoveredId(gutterId)}
        >
          <button
            type="button"
            aria-label="아래에 블록 추가"
            title="아래에 블록 추가"
            className="text-muted-foreground hover:bg-accent hover:text-foreground flex h-11 w-9 items-center justify-center rounded-lg"
            onClick={(e) =>
              setMenu({ at: e.currentTarget.getBoundingClientRect(), inline: null, after: gutterBlock.id, panel: gutterPanel! })
            }
          >
            <Plus className="size-5" />
          </button>
          <button
            type="button"
            aria-label="끌어서 옮기기, 눌러서 블록 메뉴"
            title="끌어서 옮기기 · 눌러서 블록 메뉴"
            className={cn(
              'text-muted-foreground hover:bg-accent hover:text-foreground flex h-11 w-9 touch-none items-center justify-center rounded-lg',
              isFlow(gutterBlock) ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
            )}
            onPointerDown={(e) => (isFlow(gutterBlock) ? startFlowDrag(e, gutterBlock.id) : undefined)}
            onPointerMove={moveFlowDrag}
            onPointerUp={endFlowDrag}
            onPointerCancel={() => setDrag(null)}
            onClick={() => !isFlow(gutterBlock) && select(selectedId === gutterBlock.id ? null : gutterBlock.id)}
          >
            <GripVertical className="size-5" />
          </button>
        </div>
      )}

      {selectedFound && selectedPanel && selectedAnchor && tool === 'select' && !drag && !menu && !pressing && (
        <BlockBar
          block={selectedFound.block}
          panel={selectedPanel}
          anchor={selectedAnchor}
          scale={doc.scale[selectedPanel]}
          loading={rosterLoading}
          actions={{
            update: update(selectedFound.block.id),
            remove: () => remove(selectedFound.block.id),
            duplicate: () => duplicate(selectedFound.block.id),
            toggleFrame: () => toggleFrame(selectedFound.block, selectedPanel),
            moveTo: (panel) => {
              setDoc((d) => moveTo(d, selectedFound.block.id, panel, d.panels[panel].filter(isFlow).length))
              showPanel(panel)
              toast.success(`${PANEL_LABELS[panel]} 면으로 옮겼어요`)
            },
            setFontSize: (size) => setDoc((d) => setFont(d, selectedFound.block.id, { size }), true),
            setFrame: (frame) => setDoc((d) => setFrame(d, selectedFound.block.id, frame)),
            fitWidth: () => selectedFound.block.frame && setDoc((d) => setFrame(d, selectedFound.block.id, fitContentWidth(selectedFound.block.frame!, margins))),
            pinBottom: () => selectedFound.block.frame && setDoc((d) => setFrame(d, selectedFound.block.id, pinToBottom(selectedFound.block.frame!, margins))),
            fillPanel: () => setDoc((d) => setFrame(d, selectedFound.block.id, { x: 0, y: 0, w: PANEL_W, h: PANEL_H, align: 'top' })),
            loadRoster: rosterDate ? () => void loadRoster(selectedFound.block) : undefined,
            pickImage: () => void pickImage(selectedFound.block.id),
            convert: () => {
              const next = toTextBlock(selectedFound.block)
              if (next) setDoc((d) => updateBlock(d, { ...next, id: selectedFound.block.id }))
              toast.success('자유 블록으로 바꿨어요. 휴대폰 주보에서는 인쇄면처럼 보여요.')
            },
          }}
        />
      )}

      {menu && (
        <InsertMenu
          at={menu.at}
          inline={!!menu.inline}
          onPick={pick}
          onClose={(restore) => {
            if (restore) menu.inline?.commands.focus()
            setMenu(null)
          }}
        />
      )}

      <div aria-hidden className="pointer-events-none fixed top-0 -left-[10000px] opacity-0">
        <SheetRoot variant="print" className={sheetClasses.measuring}>
          <div className="flex flex-col">
            {PANEL_KEYS.map((panel) => (
              <PanelView
                key={panel}
                panelRef={register(panel)}
                blocks={doc.panels[panel]}
                scale={doc.scale[panel]}
                margins={doc.margins}
              />
            ))}
          </div>
        </SheetRoot>
      </div>
    </div>
  )
}

function PanelFoot({ panel, fill, issueCount }: { panel: PanelKey; fill: number; issueCount: number }) {
  const over = fill > 100
  const label = over ? '넘쳐요. 글자를 줄이거나 틀을 옮기세요' : fill > 95 ? '꽉 찼어요' : fill > 80 ? '거의 찼어요' : '여유 있어요'
  return (
    <div className={cn('flex flex-1 items-center justify-between px-1 pt-3 text-base', over || issueCount ? 'text-destructive' : 'text-muted-foreground')}>
      <span className="text-foreground font-bold">{PANEL_LABELS[panel]}</span>
      <span className="flex items-center gap-2">
        <span className="bg-border h-1.5 w-20 overflow-hidden rounded-full">
          <span
            className={cn('block h-full rounded-full transition-[width] duration-500', over ? 'bg-destructive' : fill > 80 ? 'bg-amber-500' : 'bg-primary')}
            style={{ width: `${Math.min(100, fill)}%` }}
          />
        </span>
        {issueCount ? `확인할 틀 ${issueCount}개 · ` : ''}
        {label}
      </span>
    </div>
  )
}
