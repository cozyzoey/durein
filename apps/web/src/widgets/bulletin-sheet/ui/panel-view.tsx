import type { CSSProperties, Ref } from 'react'

import { DEFAULT_FONT_PT, PAPER_MARGINS } from '@/entities/bulletin/model/layout'
import { type CssRule, customCssText, hasTextBorder } from '@/entities/bulletin/model/custom-css'
import type { Block, Font, Margins } from '@/entities/bulletin/model/types'
import { cn } from '@durein/ui/lib/utils'

import { BlockView } from './block-view'
import s from './sheet.module.css'

type PanelViewProps = {
  blocks: Block[]
  scale?: number
  innerRef?: Ref<HTMLDivElement>
  panelRef?: Ref<HTMLDivElement>
  margins?: Margins
  css?: CssRule[]
}

function fontStyle(block: Block): CSSProperties {
  const font: Font = block.font ?? {}
  return {
    fontSize: `calc(${font.size ?? DEFAULT_FONT_PT}pt * var(--scale, 1))`,
    fontWeight: font.weight,
    marginBottom: font.after ? `${font.after}mm` : undefined,
    ...(font.leading ? { '--leading': font.leading, lineHeight: 1.45 * font.leading } : {}),
  } as CSSProperties
}

export function PanelView({ blocks, scale = 1, innerRef, panelRef, margins = PAPER_MARGINS, css }: PanelViewProps) {
  const custom = customCssText(
    css,
    blocks.map((b) => b.id),
    `.${s.panel}`,
  )
  return (
    <div
      ref={panelRef}
      className={s.panel}
      style={
        {
          '--scale': scale,
          '--pad': `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
        } as CSSProperties
      }
    >
      {custom && <style>{custom}</style>}
      <div ref={innerRef} className={s.panelInner}>
        {blocks
          .filter((block) => !block.frame)
          .map((block) => (
            <div
              key={block.id}
              data-block={block.id}
              className={cn(
                s.block,
                block.type === 'text' && s.textBlock,
                hasTextBorder(css, block.id) && s.boxed,
                block.type === 'roster' && block.boardId === 'serving' && s.pinned,
              )}
              style={fontStyle(block)}
            >
              <BlockView block={block} />
            </div>
          ))}
      </div>
      {blocks.map(
        (block) =>
          block.frame && (
            <div
              key={block.id}
              data-block={block.id}
              data-frame=""
              className={cn(
                s.frame,
                block.frame.align === 'bottom' && s.frameBottom,
                hasTextBorder(css, block.id) && s.boxed,
              )}
              style={{
                left: `${block.frame.x}mm`,
                top: `${block.frame.y}mm`,
                width: `${block.frame.w}mm`,
                height: `${block.frame.h}mm`,
                ...fontStyle(block),
              }}
            >
              <div className={s.frameContent}>
                <BlockView block={block} />
              </div>
            </div>
          ),
      )}
    </div>
  )
}
