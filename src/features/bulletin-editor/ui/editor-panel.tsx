import { ImagePlus, Plus } from 'lucide-react'
import { type PointerEvent as ReactPointerEvent, type Ref, useRef, useState } from 'react'

import {
  clampFrame,
  contentBox,
  frameOf,
  type Guides,
  type Handle,
  moveRect,
  PANEL_H,
  PANEL_W,
  type Rect,
  resizeRect,
  snapTargets,
} from '@/entities/bulletin/model/layout'
import type { Block, Frame, Margins, PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { type BlockIssue, type MeasuredBlock, PanelView, SheetRoot } from '@/widgets/bulletin-sheet'

import type { SlashRequest } from './rich-block'
import { type BlockUpdate, EditableBlock } from './editable-block'

export type Tool = 'select' | 'text' | 'image' | 'table'

const HANDLES: Handle[] = ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w']

const HANDLE_STYLE: Record<Handle, { left: string; top: string; cursor: string }> = {
  nw: { left: '0%', top: '0%', cursor: 'nwse-resize' },
  ne: { left: '100%', top: '0%', cursor: 'nesw-resize' },
  sw: { left: '0%', top: '100%', cursor: 'nesw-resize' },
  se: { left: '100%', top: '100%', cursor: 'nwse-resize' },
  n: { left: '50%', top: '0%', cursor: 'ns-resize' },
  s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' },
  w: { left: '0%', top: '50%', cursor: 'ew-resize' },
}

const mm = (value: number) => `${value}mm`

type Session = {
  id: string | null
  x: number
  y: number
  start: Rect
  handle: Handle | 'move' | 'draw'
  align: Frame['align']
  targets: Guides
  moved: boolean
}

type Preview = { id: string | null; frame: Frame; guides: Guides }

export function EditorPanel({
  panel,
  blocks,
  scale,
  margins,
  rects,
  issues,
  overflow,
  tool,
  selectedId,
  hoveredId,
  dropY,
  panelRef,
  onSelect,
  onHover,
  update,
  onSlash,
  onCommitFrame,
  onDraw,
  onPickImage,
  onAddFirst,
  imageFolder,
}: {
  panel: PanelKey
  blocks: Block[]
  scale: number
  margins: Margins
  rects: Record<string, MeasuredBlock>
  issues: Record<string, BlockIssue>
  overflow: boolean
  tool: Tool
  selectedId: string | null
  hoveredId: string | null
  dropY: number | null
  panelRef: Ref<HTMLDivElement>
  onSelect: (id: string | null) => void
  onHover: (id: string | null) => void
  update: (id: string) => BlockUpdate
  onSlash: (id: string, request: SlashRequest) => void
  onCommitFrame: (id: string, frame: Frame) => void
  onDraw: (panel: PanelKey, tool: Exclude<Tool, 'select'>, frame: Frame) => void
  onPickImage: (id: string) => void
  onAddFirst: (panel: PanelKey, rect: DOMRect) => void
  imageFolder: string
}) {
  const surface = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const box = contentBox(margins)
  const shown = preview?.id
    ? blocks.map((b) => (b.id === preview.id ? { ...b, frame: preview.frame } : b))
    : blocks
  const empty = blocks.length === 0

  function toMm(event: { clientX: number; clientY: number }) {
    const r = surface.current!.getBoundingClientRect()
    const ratio = r.width / PANEL_W
    return { x: (event.clientX - r.left) / ratio, y: (event.clientY - r.top) / ratio }
  }

  function begin(event: ReactPointerEvent, id: string | null, handle: Session['handle']) {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const point = toMm(event)
    const block = id ? blocks.find((b) => b.id === id) : null
    const start: Rect = block?.frame ?? (id ? rects[id] : undefined) ?? { x: point.x, y: point.y, w: 0, h: 0 }
    ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
    if (id) onSelect(id)
    session.current = {
      id,
      x: point.x,
      y: point.y,
      start,
      handle,
      align: block?.frame?.align ?? 'top',
      targets: snapTargets(
        margins,
        Object.entries(rects)
          .filter(([key]) => key !== id)
          .map(([, r]) => r),
      ),
      moved: false,
    }
  }

  function move(event: ReactPointerEvent) {
    const s = session.current
    if (!s) {
      if (tool === 'select') onHover(hitTest(toMm(event)))
      return
    }
    const point = toMm(event)
    const dx = point.x - s.x
    const dy = point.y - s.y
    if (!s.moved && Math.hypot(dx, dy) < 0.8) return
    s.moved = true
    const threshold = event.altKey ? 0 : 1.5
    let next: { rect: Rect; guides: Guides }
    if (s.handle === 'draw') {
      const end = event.altKey ? point : moveRect({ ...point, w: 0, h: 0 }, 0, 0, s.targets, threshold).rect
      next = {
        rect: {
          x: Math.min(s.x, end.x),
          y: Math.min(s.y, end.y),
          w: Math.abs(end.x - s.x),
          h: Math.abs(end.y - s.y),
        },
        guides: { x: [], y: [] },
      }
    } else if (s.handle === 'move') next = moveRect(s.start, dx, dy, s.targets, threshold)
    else next = resizeRect(s.start, s.handle, dx, dy, s.targets, threshold)
    setPreview({ id: s.id, frame: clampFrame(frameOf(next.rect, s.align)), guides: next.guides })
  }

  function end() {
    const s = session.current
    session.current = null
    const result = preview
    setPreview(null)
    if (!s) return
    if (s.handle === 'draw') {
      if (tool === 'select') return
      const frame =
        result && result.frame.w >= 8 && result.frame.h >= 6
          ? result.frame
          : clampFrame({ x: s.x, y: s.y, w: tool === 'image' ? 50 : 60, h: tool === 'image' ? 40 : 20, align: 'top' })
      onDraw(panel, tool, frame)
      return
    }
    if (s.id && s.moved && result) onCommitFrame(s.id, result.frame)
  }

  function hitTest(point: { x: number; y: number }) {
    let best: { id: string; area: number; framed: boolean } | null = null
    for (const block of blocks) {
      const r = rects[block.id]
      if (!r) continue
      const pad = block.frame ? 0 : 14
      if (point.x < r.x - pad || point.x > r.x + r.w || point.y < r.y - 1 || point.y > r.y + r.h + 1) continue
      const area = r.w * r.h
      const framed = !!block.frame
      if (!best || (framed && !best.framed) || (framed === best.framed && area < best.area))
        best = { id: block.id, area, framed }
    }
    return best?.id ?? null
  }

  return (
    <div
      ref={surface}
      className={cn('relative bg-white shadow-[0_2px_6px_rgb(25_31_40/0.08),0_12px_40px_rgb(25_31_40/0.1)]', tool !== 'select' && 'cursor-crosshair')}
      style={{ width: mm(PANEL_W), height: mm(PANEL_H) }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={() => !session.current && onHover(null)}
      onPointerDown={(event) => {
        if (tool !== 'select') begin(event, null, 'draw')
      }}
    >
      <SheetRoot variant="print">
        <PanelView
          panelRef={panelRef}
          blocks={shown}
          scale={scale}
          margins={margins}
          renderBlock={(block) => (
            <EditableBlock
              block={block}
              update={update(block.id)}
              onSlash={(request) => onSlash(block.id, request)}
              imageFolder={imageFolder}
            />
          )}
        />
      </SheetRoot>
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute border border-dashed border-sky-500/30"
          style={{ left: mm(box.x), top: mm(box.y), width: mm(box.w), height: mm(box.h) }}
        />
        {overflow && (
          <div className="absolute inset-x-0 border-t-2 border-red-500" style={{ top: mm(box.y + box.h) }}>
            <span className="absolute top-1 right-2 rounded-md bg-red-500 px-2 text-base leading-7 font-semibold text-white">
              여기부터 잘려요
            </span>
          </div>
        )}
        {shown.map((block) => {
          const rect = block.frame ?? rects[block.id]
          if (!rect) return null
          const selected = block.id === selectedId
          const hovered = block.id === hoveredId
          const issue = issues[block.id]
          const framed = !!block.frame
          const solid = block.type === 'image' || block.type === 'reserved'
          return (
            <div
              key={block.id}
              className={cn(
                'absolute',
                framed && 'outline outline-1 outline-sky-500/40',
                hovered && !selected && 'outline outline-1 outline-sky-500/70',
                issue && 'bg-red-500/5 outline-2 outline-red-500',
                selected && 'outline-primary outline-2',
              )}
              style={{ left: mm(rect.x), top: mm(rect.y), width: mm(rect.w), height: mm(rect.h) }}
            >
              {issue && (
                <span className="absolute -top-6 right-0 rounded-md bg-red-500 px-2 text-base leading-7 font-semibold whitespace-nowrap text-white">
                  {issue === 'overset' ? '내용이 틀보다 길어요' : '다른 틀과 겹쳐요'}
                </span>
              )}
              {framed && tool === 'select' && solid && (
                <div
                  className="pointer-events-auto absolute inset-0 cursor-move"
                  onPointerDown={(e) => begin(e, block.id, 'move')}
                  onDoubleClick={() => block.type === 'image' && onPickImage(block.id)}
                />
              )}
              {framed && tool === 'select' && !solid && (
                <>
                  {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                    <div
                      key={side}
                      className="pointer-events-auto absolute cursor-move"
                      style={
                        side === 'top' || side === 'bottom'
                          ? { left: 0, right: 0, height: '2.2mm', [side]: '-1.1mm' }
                          : { top: 0, bottom: 0, width: '2.2mm', [side]: '-1.1mm' }
                      }
                      onPointerDown={(e) => begin(e, block.id, 'move')}
                    />
                  ))}
                </>
              )}
              {block.type === 'image' && !block.src && tool === 'select' && (
                <button
                  type="button"
                  className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-1 border border-dashed border-slate-400 bg-slate-50 text-[15px] font-semibold text-slate-500 hover:bg-slate-100"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onPickImage(block.id)}
                >
                  <ImagePlus className="size-6" />
                  이미지 넣기
                </button>
              )}
              {selected &&
                framed &&
                tool === 'select' &&
                HANDLES.map((handle) => (
                  <span
                    key={handle}
                    aria-hidden
                    data-handle={handle}
                    className="border-primary pointer-events-auto absolute size-[3mm] -translate-x-1/2 -translate-y-1/2 rounded-[0.6mm] border-[0.45mm] bg-white"
                    style={HANDLE_STYLE[handle]}
                    onPointerDown={(e) => begin(e, block.id, handle)}
                  />
                ))}
            </div>
          )
        })}
        {preview && !preview.id && (
          <div
            className="border-primary bg-primary/5 absolute border-2 border-dashed"
            style={{
              left: mm(preview.frame.x),
              top: mm(preview.frame.y),
              width: mm(preview.frame.w),
              height: mm(preview.frame.h),
            }}
          />
        )}
        {preview?.guides.x.map((x) => (
          <div key={`x${x}`} className="absolute inset-y-0 w-[0.25mm] bg-fuchsia-500" style={{ left: mm(x) }} />
        ))}
        {preview?.guides.y.map((y) => (
          <div key={`y${y}`} className="absolute inset-x-0 h-[0.25mm] bg-fuchsia-500" style={{ top: mm(y) }} />
        ))}
        {dropY !== null && (
          <div
            className="bg-primary absolute h-[0.7mm] rounded-full"
            style={{ left: mm(box.x), width: mm(box.w), top: mm(dropY) }}
          />
        )}
        {empty && tool === 'select' && (
          <div
            className="pointer-events-none absolute flex flex-col items-center justify-center gap-3 text-center"
            style={{ left: mm(box.x), top: mm(box.y), width: mm(box.w), height: mm(box.h) }}
          >
            <button
              type="button"
              className="bg-card text-foreground hover:bg-accent pointer-events-auto flex h-14 items-center gap-2 rounded-2xl border-2 border-dashed px-6 text-lg font-bold"
              onClick={(e) => onAddFirst(panel, e.currentTarget.getBoundingClientRect())}
            >
              <Plus className="size-6" /> 블록 추가
            </button>
            <span className="text-muted-foreground text-base">또는 위에서 글상자·이미지·표를 골라 면 위에 그리세요</span>
          </div>
        )}
      </div>
    </div>
  )
}
