import type { CSSProperties, ReactNode, Ref } from 'react'

import { PAPER_MARGINS } from '@/entities/bulletin/model/layout'
import type { Block, Font, Margins } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'

import { BlockView } from './block-view'
import s from './sheet.module.css'

type PanelViewProps = {
  blocks: Block[]
  scale?: number
  innerRef?: Ref<HTMLDivElement>
  panelRef?: Ref<HTMLDivElement>
  margins?: Margins
  renderBlock?: (block: Block) => ReactNode
}

function fontStyle(font: Font | undefined): CSSProperties | undefined {
  if (!font) return undefined
  return {
    fontSize: font.size ? `calc(${font.size}pt * var(--scale, 1))` : undefined,
    fontWeight: font.weight,
  }
}

export function PanelView({
  blocks,
  scale = 1,
  innerRef,
  panelRef,
  margins = PAPER_MARGINS,
  renderBlock = (block) => <BlockView block={block} />,
}: PanelViewProps) {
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
      <div ref={innerRef} className={s.panelInner}>
        {blocks
          .filter((block) => !block.frame)
          .map((block) => (
            <div key={block.id} data-block={block.id} className={s.block} style={fontStyle(block.font)}>
              {renderBlock(block)}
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
              className={cn(s.frame, block.frame.align === 'bottom' && s.frameBottom)}
              style={{
                left: `${block.frame.x}mm`,
                top: `${block.frame.y}mm`,
                width: `${block.frame.w}mm`,
                height: `${block.frame.h}mm`,
                ...fontStyle(block.font),
              }}
            >
              <div className={s.frameContent}>{renderBlock(block)}</div>
            </div>
          ),
      )}
    </div>
  )
}
