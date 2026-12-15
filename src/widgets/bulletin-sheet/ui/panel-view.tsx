import type { CSSProperties, Ref } from 'react'

import type { Block } from '@/entities/bulletin/model/types'

import { BlockView } from './block-view'
import s from './sheet.module.css'

type PanelViewProps = {
  blocks: Block[]
  scale?: number
  innerRef?: Ref<HTMLDivElement>
  panelRef?: Ref<HTMLDivElement>
}

export function PanelView({ blocks, scale = 1, innerRef, panelRef }: PanelViewProps) {
  return (
    <div ref={panelRef} className={s.panel} style={{ '--scale': scale } as CSSProperties}>
      <div ref={innerRef} className={s.panelInner}>
        {blocks.map((block) => (
          <div key={block.id} className={s.block}>
            <BlockView block={block} />
          </div>
        ))}
      </div>
    </div>
  )
}
