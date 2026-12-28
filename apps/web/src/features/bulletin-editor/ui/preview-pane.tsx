import { useLayoutEffect, useRef, useState } from 'react'

import { PANEL_H, PANEL_W } from '@/entities/bulletin/model/layout'
import { type BulletinDoc, PANEL_LABELS, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'
import { MM } from '@durein/ui/scaled-box'
import { PanelView, type PanelFill, type PanelIssues, SheetRoot } from '@/widgets/bulletin-sheet'

const PAGE_W = PANEL_W * MM
const PAGE_H = PANEL_H * MM
const GAP = 24
const MIN_W = 240
const MAX_W = 560
const CAPTION_H = 36

export function PreviewPane({
  doc,
  panels,
  fill,
  issues,
  selectedId,
  onLocate,
}: {
  doc: BulletinDoc
  panels: readonly PanelKey[]
  fill: PanelFill
  issues: PanelIssues
  selectedId: string | null
  onLocate: (id: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(MIN_W)
  const count = panels.length

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const inner = el.clientWidth - GAP * 2
      const cols = Math.max(1, Math.min(count, Math.floor((inner + GAP) / (MIN_W + GAP))))
      const byWidth = (inner - GAP * (cols - 1)) / cols
      const byHeight = ((el.clientHeight - GAP * 2 - CAPTION_H) * PAGE_W) / PAGE_H
      setWidth(Math.max(200, Math.min(MAX_W, byWidth, cols === count ? byHeight : Infinity)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [count])

  useLayoutEffect(() => {
    const root = grid.current
    if (!root) return
    root.querySelectorAll('[data-selected]').forEach((el) => el.removeAttribute('data-selected'))
    if (selectedId) root.querySelector(`[data-block="${CSS.escape(selectedId)}"]`)?.setAttribute('data-selected', '')
  })

  const scale = width / PAGE_W

  return (
    <div ref={box} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto" style={{ padding: GAP }}>
      <div
        ref={grid}
        className="flex flex-wrap justify-center [&_[data-block]]:cursor-pointer [&_[data-block]:hover]:outline [&_[data-block]:hover]:outline-1 [&_[data-block]:hover]:outline-sky-400/70 [&_[data-selected]]:outline [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-sky-500"
        style={{ gap: GAP }}
        onClick={(event) => {
          const id = (event.target as HTMLElement).closest<HTMLElement>('[data-block]')?.dataset.block
          if (id) onLocate(id)
        }}
      >
        {panels.map((panel) => {
          const over = fill[panel] > 100
          const issueCount = Object.keys(issues[panel]).length
          return (
            <figure key={panel} className="flex flex-col gap-2" style={{ width }}>
              <div
                className="relative overflow-hidden bg-white shadow-[0_2px_6px_rgb(25_31_40/0.08),0_12px_40px_rgb(25_31_40/0.1)] ring-1 ring-neutral-200"
                style={{ width, height: PAGE_H * scale }}
              >
                <div
                  className="origin-top-left"
                  style={{ width: `${PANEL_W}mm`, height: `${PANEL_H}mm`, transform: `scale(${scale})` }}
                >
                  <SheetRoot variant="print">
                    <PanelView blocks={doc.panels[panel]} scale={doc.scale[panel]} margins={doc.margins} />
                  </SheetRoot>
                </div>
                {over && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-red-500/80" />}
              </div>
              <figcaption
                className={cn(
                  'flex justify-between gap-2 text-base',
                  over || issueCount ? 'text-destructive font-semibold' : 'text-muted-foreground',
                )}
              >
                <span>{PANEL_LABELS[panel]}</span>
                <span>{over ? '넘쳐서 아래가 잘려요' : issueCount ? `확인할 칸 ${issueCount}개` : ''}</span>
              </figcaption>
            </figure>
          )
        })}
      </div>
    </div>
  )
}
