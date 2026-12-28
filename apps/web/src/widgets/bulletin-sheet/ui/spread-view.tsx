import { SIDES, type BulletinDoc, type SideKey } from '@/entities/bulletin/model/types'

import { PanelView } from './panel-view'
import s from './sheet.module.css'

export function SpreadView({ doc, side }: { doc: BulletinDoc; side: SideKey }) {
  const def = SIDES.find((d) => d.key === side)!
  return (
    <div className={s.spread}>
      {def.panels.map((panel) => (
        <PanelView
          key={panel}
          blocks={doc.panels[panel]}
          scale={doc.scale[panel]}
          margins={doc.margins}
          css={doc.css}
        />
      ))}
    </div>
  )
}
