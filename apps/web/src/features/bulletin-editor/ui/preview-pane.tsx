import { useLayoutEffect, useRef, useState } from 'react'

import { PANEL_H, PANEL_W } from '@/entities/bulletin/model/layout'
import { type BulletinDoc, PANEL_LABELS, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'
import { MM } from '@durein/ui/scaled-box'
import { PanelView, type PanelFill, type PanelIssues, SheetRoot } from '@/widgets/bulletin-sheet'

const SPREAD_W = PANEL_W * 2 * MM
const SPREAD_H = PANEL_H * MM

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
  const sheet = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.5)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const width = el.clientWidth - 32
      const height = el.clientHeight - 64
      const byWidth = width / SPREAD_W
      setScale(Math.max(0.2, window.innerWidth >= 1024 ? Math.min(byWidth, height / SPREAD_H) : byWidth))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const root = sheet.current
    if (!root) return
    root.querySelectorAll('[data-selected]').forEach((el) => el.removeAttribute('data-selected'))
    if (selectedId) root.querySelector(`[data-block="${CSS.escape(selectedId)}"]`)?.setAttribute('data-selected', '')
  })

  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col items-center overflow-auto px-4 pb-4">
      <div style={{ width: SPREAD_W * scale, height: SPREAD_H * scale }} className="shrink-0">
        <div
          ref={sheet}
          className="flex origin-top-left [&_[data-block]]:cursor-pointer [&_[data-block]:hover]:outline [&_[data-block]:hover]:outline-1 [&_[data-block]:hover]:outline-sky-400/70 [&_[data-selected]]:outline [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-sky-500"
          style={{ width: SPREAD_W, transform: `scale(${scale})` }}
          onClick={(event) => {
            const id = (event.target as HTMLElement).closest<HTMLElement>('[data-block]')?.dataset.block
            if (id) onLocate(id)
          }}
        >
          {panels.map((panel, i) => (
            <div
              key={panel}
              className={cn(
                'relative bg-white shadow-[0_2px_6px_rgb(25_31_40/0.08),0_12px_40px_rgb(25_31_40/0.1)]',
                i === 1 && 'border-l border-dashed border-neutral-300',
              )}
              style={{ width: `${PANEL_W}mm`, height: `${PANEL_H}mm` }}
            >
              <SheetRoot variant="print">
                <PanelView blocks={doc.panels[panel]} scale={doc.scale[panel]} margins={doc.margins} />
              </SheetRoot>
              {fill[panel] > 100 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5mm] bg-red-500/80" />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 gap-8 pt-2" style={{ width: SPREAD_W * scale }}>
        {panels.map((panel) => {
          const over = fill[panel] > 100
          const count = Object.keys(issues[panel]).length
          return (
            <div
              key={panel}
              className={cn(
                'flex flex-1 justify-between text-base',
                over || count ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              <span className="text-foreground font-bold">{PANEL_LABELS[panel]}</span>
              <span>{over ? '넘쳐서 아래가 잘려요' : count ? `확인할 칸 ${count}개` : `${fill[panel]}%`}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
