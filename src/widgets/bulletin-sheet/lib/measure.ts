import type { Rect } from '@/entities/bulletin/model/layout'
import { MM } from '@/shared/ui/scaled-box'

export type MeasuredBlock = Rect & { framed: boolean; overset: boolean; contentH: number }

export function measureBlocks(panel: HTMLElement) {
  const result: Record<string, MeasuredBlock> = {}
  const origin = panel.getBoundingClientRect()
  const ratio = origin.width / panel.offsetWidth || 1
  panel.querySelectorAll<HTMLElement>('[data-block]').forEach((el) => {
    const box = el.getBoundingClientRect()
    const framed = el.hasAttribute('data-frame')
    const content = framed ? (el.firstElementChild as HTMLElement | null) : null
    result[el.dataset.block!] = {
      x: (box.left - origin.left) / ratio / MM,
      y: (box.top - origin.top) / ratio / MM,
      w: box.width / ratio / MM,
      h: box.height / ratio / MM,
      framed,
      overset: !!content && content.offsetHeight > el.clientHeight + 1,
      contentH: (content ?? el).offsetHeight / MM,
    }
  })
  return result
}
