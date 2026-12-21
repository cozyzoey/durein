import type { Rect } from '@/entities/bulletin/model/layout'
import type { Block, BulletinDoc, PanelKey } from '@/entities/bulletin/model/types'

export function isFlow(block: Block) {
  return !block.frame && block.type !== 'reserved'
}

export function flowDrop(
  blocks: Block[],
  rects: Record<string, Rect>,
  y: number,
  dragged: string,
): { index: number; lineY: number } {
  const flows = blocks.filter((b) => isFlow(b) && b.id !== dragged && rects[b.id])
  for (const block of flows) {
    const r = rects[block.id]
    if (y < r.y + r.h / 2) return { index: blocks.indexOf(block), lineY: r.y - 1 }
  }
  const last = flows.at(-1)
  return { index: blocks.length, lineY: last ? rects[last.id].y + rects[last.id].h + 1 : 0 }
}

export function moveTo(doc: BulletinDoc, blockId: string, panel: PanelKey, index: number): BulletinDoc {
  const source = Object.entries(doc.panels).find(([, list]) => list.some((b) => b.id === blockId))
  if (!source) return doc
  const [fromPanel, fromList] = source as [PanelKey, Block[]]
  const block = fromList.find((b) => b.id === blockId)!
  const fromIndex = fromList.indexOf(block)
  const panels = { ...doc.panels, [fromPanel]: fromList.filter((b) => b.id !== blockId) }
  const target = [...panels[panel]]
  const at = fromPanel === panel && fromIndex < index ? index - 1 : index
  target.splice(Math.max(0, Math.min(at, target.length)), 0, block)
  return { ...doc, panels: { ...panels, [panel]: target } }
}
