import { useLayoutEffect, useRef, useState } from 'react'

import { PANEL_H, PANEL_W } from '@/entities/bulletin/model/layout'
import { type BulletinDoc, PANEL_LABELS, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'
import { MM } from '@durein/ui/scaled-box'
import { PanelView, type PanelFill, type PanelIssues, SheetRoot } from '@/widgets/bulletin-sheet'

const PAGE_W = PANEL_W * MM
const PAGE_H = PANEL_H * MM
const GAP = 24
const MIN_W = 220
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
  const [{ width, side }, setLayout] = useState({ width: MIN_W, side: true })
  const count = panels.length
  const warn = panels.some((panel) => fill[panel] > 100 || Object.keys(issues[panel]).length > 0)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const inner = el.clientWidth - GAP * 2
      const side = count > 1 && inner >= MIN_W * count
      const byWidth = side ? inner / count : inner
      const byHeight = ((el.clientHeight - GAP * 2 - (warn ? CAPTION_H : 0)) * PAGE_W) / PAGE_H
      setLayout({ width: Math.max(160, Math.min(MAX_W, byWidth, side ? byHeight : Infinity)), side })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [count, warn])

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
        className={cn(
          'mx-auto flex w-fit shadow-[0_2px_6px_rgb(25_31_40/0.08),0_12px_40px_rgb(25_31_40/0.1)] ring-1 ring-neutral-200 [&_[data-block]]:cursor-pointer [&_[data-block]:hover]:outline [&_[data-block]:hover]:outline-1 [&_[data-block]:hover]:outline-sky-400/70 [&_[data-selected]]:outline [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-sky-500',
          !side && 'flex-col',
        )}
        onClick={(event) => {
          const id = (event.target as HTMLElement).closest<HTMLElement>('[data-block]')?.dataset.block
          if (id) onLocate(id)
        }}
      >
        {panels.map((panel, index) => (
          <div
            key={panel}
            aria-label={PANEL_LABELS[panel]}
            className={cn(
              'relative overflow-hidden bg-white',
              index > 0 &&
                (side ? 'border-l border-dashed border-neutral-300' : 'border-t border-dashed border-neutral-300'),
            )}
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
            {fill[panel] > 100 && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-red-500/80" />}
          </div>
        ))}
      </div>
      {warn && (
        <div className={cn('text-destructive mx-auto flex w-fit pt-2 text-base font-semibold', !side && 'flex-col')}>
          {panels.map((panel) => {
            const issueCount = Object.keys(issues[panel]).length
            const text = fill[panel] > 100 ? '넘쳐서 아래가 잘려요' : issueCount ? `확인할 칸 ${issueCount}개` : ''
            return (
              <span key={panel} style={{ width: side ? width : undefined }}>
                {text && `${PANEL_LABELS[panel]}: ${text}`}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
