'use client'

import { useRef, useState } from 'react'

import { PANEL_LABELS, READ_ORDER, SIDES, type BulletinDoc, type PanelKey } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'
import { MM, ScaledBox } from '@/shared/ui/scaled-box'
import { PanelView, SheetRoot, SpreadView } from '@/widgets/bulletin-sheet'

export function BulletinReader({ doc }: { doc: BulletinDoc }) {
  const panels = READ_ORDER.filter((key) => doc.panels[key].length > 0)
  const [active, setActive] = useState<PanelKey>(panels[0] ?? 'cover')
  const [mode, setMode] = useState<'flow' | 'a4'>('flow')
  const scroller = useRef<HTMLDivElement>(null)

  function jumpTo(key: PanelKey) {
    setActive(key)
    const el = scroller.current?.querySelector<HTMLElement>(`[data-panel="${key}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' })
  }

  function handleScroll() {
    const el = scroller.current
    if (!el) return
    const index = Math.round(el.scrollLeft / el.clientWidth)
    const key = panels[index]
    if (key && key !== active) setActive(key)
  }

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background/95 px-4 backdrop-blur lg:px-8">
        <div role="tablist" className="flex flex-1 gap-1 overflow-x-auto py-2">
          {mode === 'flow' &&
            panels.map((key) => (
              <button
                key={key}
                role="tab"
                aria-selected={active === key}
                onClick={() => jumpTo(key)}
                className={cn(
                  'h-11 shrink-0 rounded-full px-4 text-base font-medium text-muted-foreground',
                  active === key && 'bg-primary text-primary-foreground',
                )}
              >
                {PANEL_LABELS[key]}
              </button>
            ))}
        </div>
        <div className="hidden gap-1 lg:flex">
          <button
            onClick={() => setMode('flow')}
            className={cn('h-11 rounded-md px-3 text-base', mode === 'flow' ? 'bg-accent font-semibold' : 'text-muted-foreground')}
          >
            한 줄 보기
          </button>
          <button
            onClick={() => setMode('a4')}
            className={cn('h-11 rounded-md px-3 text-base', mode === 'a4' ? 'bg-accent font-semibold' : 'text-muted-foreground')}
          >
            A4 펼침면
          </button>
        </div>
      </div>
      {mode === 'flow' ? (
        <div
          ref={scroller}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
        >
          {panels.map((key) => (
            <section key={key} data-panel={key} className="w-full shrink-0 snap-start px-4 lg:px-8" aria-label={PANEL_LABELS[key]}>
              <div className="mx-auto max-w-xl">
                <SheetRoot variant="screen">
                  <PanelView blocks={doc.panels[key]} />
                </SheetRoot>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-6 bg-muted px-8 py-6">
          {SIDES.map((side) => (
            <div key={side.key} className="mx-auto w-full max-w-5xl">
              <p className="mb-2 text-base font-semibold">{side.label}</p>
              <div className="shadow-sm">
                <ScaledBox width={297 * MM} height={210 * MM}>
                  <SheetRoot variant="print">
                    <SpreadView doc={doc} side={side.key} />
                  </SheetRoot>
                </ScaledBox>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
