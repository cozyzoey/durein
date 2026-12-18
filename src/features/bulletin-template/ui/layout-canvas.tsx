import { type PointerEvent as ReactPointerEvent, useLayoutEffect, useRef, useState } from 'react'

import {
  clampFrame,
  contentBox,
  frameOf,
  marginsOf,
  type Guides,
  type Handle,
  moveRect,
  PANEL_H,
  PANEL_W,
  type Rect,
  resizeRect,
  snapTargets,
} from '@/entities/bulletin/model/layout'
import {
  BLOCK_TYPE_LABELS,
  type BulletinDoc,
  type Frame,
  PANEL_LABELS,
  type PanelKey,
} from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { MM, ScaledBox } from '@/shared/ui/scaled-box'
import { type BlockIssue, type MeasuredBlock, measureBlocks, PanelView, SheetRoot } from '@/widgets/bulletin-sheet'

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const HANDLE_POS: Record<Handle, { left: string; top: string; cursor: string }> = {
  nw: { left: '0%', top: '0%', cursor: 'nwse-resize' },
  n: { left: '50%', top: '0%', cursor: 'ns-resize' },
  ne: { left: '100%', top: '0%', cursor: 'nesw-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' },
  se: { left: '100%', top: '100%', cursor: 'nwse-resize' },
  s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  sw: { left: '0%', top: '100%', cursor: 'nesw-resize' },
  w: { left: '0%', top: '50%', cursor: 'ew-resize' },
}

type Session = {
  id: string
  pointerX: number
  pointerY: number
  pxPerMm: number
  start: Rect
  handle: Handle | null
  align: Frame['align']
  targets: Guides
  moved: boolean
}

type Drag = { id: string; rect: Rect; guides: Guides; align: Frame['align'] }

const mm = (value: number) => `${value}mm`

export function LayoutPanel({
  panel,
  doc,
  issues,
  selectedId,
  onSelect,
  onCommit,
  onOpen,
}: {
  panel: PanelKey
  doc: BulletinDoc
  issues: Record<string, BlockIssue>
  selectedId: string | null
  onSelect: (id: string | null) => void
  onCommit: (id: string, frame: Frame) => void
  onOpen: (id: string) => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const [rects, setRects] = useState<Record<string, MeasuredBlock>>({})
  const [drag, setDrag] = useState<Drag | null>(null)
  const margins = marginsOf(doc)
  const box = contentBox(margins)
  const blocks = drag
    ? doc.panels[panel].map((b) => (b.id === drag.id ? { ...b, frame: frameOf(drag.rect, drag.align) } : b))
    : doc.panels[panel]

  useLayoutEffect(() => {
    let cancelled = false
    function measure() {
      if (cancelled || !panelRef.current) return
      setRects(measureBlocks(panelRef.current))
    }
    measure()
    document.fonts?.ready.then(measure)
    return () => {
      cancelled = true
    }
  }, [doc, drag])

  function begin(event: ReactPointerEvent, id: string, handle: Handle | null) {
    if (event.button !== 0 || !panelRef.current) return
    event.stopPropagation()
    const rect = rects[id]
    if (!rect) return
    const block = doc.panels[panel].find((b) => b.id === id)
    if (!block) return
    onSelect(id)
    ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
    const others = Object.entries(rects)
      .filter(([key]) => key !== id)
      .map(([, r]) => r)
    session.current = {
      id,
      pointerX: event.clientX,
      pointerY: event.clientY,
      pxPerMm: panelRef.current.getBoundingClientRect().width / PANEL_W,
      start: block.frame ?? rect,
      handle,
      align: block.frame?.align ?? 'top',
      targets: snapTargets(margins, others),
      moved: false,
    }
  }

  function move(event: ReactPointerEvent) {
    const s = session.current
    if (!s) return
    const dx = (event.clientX - s.pointerX) / s.pxPerMm
    const dy = (event.clientY - s.pointerY) / s.pxPerMm
    if (!s.moved && Math.hypot(dx, dy) < 0.8) return
    s.moved = true
    const threshold = event.altKey ? 0 : 1.5
    const next = s.handle
      ? resizeRect(s.start, s.handle, dx, dy, s.targets, threshold)
      : moveRect(s.start, dx, dy, s.targets, threshold)
    setDrag({ id: s.id, rect: clampFrame(frameOf(next.rect, s.align)), guides: next.guides, align: s.align })
  }

  function end() {
    const s = session.current
    session.current = null
    if (s?.moved && drag) onCommit(s.id, frameOf(drag.rect, drag.align))
    setDrag(null)
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <h2 className="text-lg font-bold">{PANEL_LABELS[panel]}</h2>
      <div className="bg-white shadow-[0_2px_10px_rgb(25_31_40/0.12)]">
        <ScaledBox width={PANEL_W * MM} height={PANEL_H * MM}>
          <div className="relative" onPointerDown={() => onSelect(null)}>
            <SheetRoot variant="print">
              <PanelView panelRef={panelRef} blocks={blocks} scale={doc.scale[panel]} margins={margins} />
            </SheetRoot>
            <div className="absolute inset-0">
              <div
                className="pointer-events-none absolute border border-dashed border-cyan-500/60"
                style={{ left: mm(box.x), top: mm(box.y), width: mm(box.w), height: mm(box.h) }}
              />
              {blocks.map((block) => {
                const rect = block.frame ?? rects[block.id]
                if (!rect) return null
                const selected = block.id === selectedId
                const issue = issues[block.id]
                return (
                  <div
                    key={block.id}
                    role="button"
                    tabIndex={-1}
                    title={`${BLOCK_TYPE_LABELS[block.type]}${block.frame ? '' : ' (흐름)'}`}
                    aria-label={BLOCK_TYPE_LABELS[block.type]}
                    aria-pressed={selected}
                    onPointerDown={(e) => begin(e, block.id, null)}
                    onPointerMove={move}
                    onPointerUp={end}
                    onPointerCancel={end}
                    onDoubleClick={() => onOpen(block.id)}
                    className={cn(
                      'hover:bg-primary/5 absolute cursor-move touch-none outline-offset-0',
                      block.frame
                        ? 'outline outline-1 outline-sky-500/70'
                        : 'outline-1 outline-slate-400/80 hover:outline-dashed',
                      issue && 'bg-destructive/10 outline-destructive outline-2',
                      selected && 'outline-primary outline-2',
                    )}
                    style={{ left: mm(rect.x), top: mm(rect.y), width: mm(rect.w), height: mm(rect.h) }}
                  >
                    {selected &&
                      block.frame &&
                      HANDLES.map((handle) => (
                        <span
                          key={handle}
                          aria-hidden
                          onPointerDown={(e) => begin(e, block.id, handle)}
                          onPointerMove={move}
                          onPointerUp={end}
                          onPointerCancel={end}
                          className="border-primary absolute size-[2.6mm] -translate-x-1/2 -translate-y-1/2 border-[0.3mm] bg-white"
                          style={HANDLE_POS[handle]}
                        />
                      ))}
                  </div>
                )
              })}
              {drag?.guides.x.map((x) => (
                <div
                  key={`x${x}`}
                  className="pointer-events-none absolute inset-y-0 w-[0.25mm] bg-fuchsia-500"
                  style={{ left: mm(x) }}
                />
              ))}
              {drag?.guides.y.map((y) => (
                <div
                  key={`y${y}`}
                  className="pointer-events-none absolute inset-x-0 h-[0.25mm] bg-fuchsia-500"
                  style={{ top: mm(y) }}
                />
              ))}
            </div>
          </div>
        </ScaledBox>
      </div>
    </div>
  )
}
