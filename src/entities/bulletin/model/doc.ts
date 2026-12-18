import { newId } from './ids'
import { issueFor, koreanDateLabel } from './issue'
import { docSchema } from './schema'
import { type Block, type BlockType, type BulletinDoc, PANEL_KEYS, type PanelKey, type RichNode } from './types'

export type BlockLocation = { panel: PanelKey; index: number }

export function createBlock(type: BlockType): Block {
  const id = newId()
  switch (type) {
    case 'cover':
      return {
        id,
        type,
        layout: 'full',
        denomination: '대한예수교장로회',
        churchName: '두레교회',
        dateLabel: '',
        issueLabel: '',
        motto: '',
        footer: '',
      }
    case 'header':
      return { id, type, title: '새 제목', time: '', lines: '' }
    case 'order':
      return {
        id,
        type,
        rows: [{ id: newId(), stand: false, name: '새 순서', content: '', by: '사회자' }],
      }
    case 'scripture':
      return { id, type, passages: [{ id: newId(), label: '', verses: '' }] }
    case 'text':
      return { id, type, content: richParagraphs(['여기에 입력하세요.']), boxed: true }
    case 'roster':
      return { id, type, label: '예배섬김', boardId: 'serving', rows: [] }
    case 'news':
      return { id, type, title: '교회소식', items: [{ id: newId(), text: '' }] }
    case 'schedule':
      return { id, type, title: '예배시간', rows: [{ id: newId(), name: '', time: '', place: '' }] }
    case 'reserved':
      return { id, type, label: '용지 인쇄 영역', frame: { x: 49.25, y: 85, w: 50, h: 40, align: 'top' } }
  }
}

export function richParagraphs(lines: string[]): RichNode {
  return {
    type: 'doc',
    content: lines.map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : undefined,
    })),
  }
}

export function emptyDoc(): BulletinDoc {
  return {
    version: 1,
    panels: { notice: [], cover: [], day: [], pm: [] },
    scale: { notice: 1, cover: 1, day: 1, pm: 1 },
  }
}

export function parseDoc(raw: unknown): BulletinDoc {
  const result = docSchema.safeParse(raw)
  return result.success ? result.data : emptyDoc()
}

export function findBlock(doc: BulletinDoc, blockId: string): (BlockLocation & { block: Block }) | null {
  for (const panel of PANEL_KEYS) {
    const index = doc.panels[panel].findIndex((b) => b.id === blockId)
    if (index >= 0) return { panel, index, block: doc.panels[panel][index] }
  }
  return null
}

function withPanels(doc: BulletinDoc, panels: Partial<BulletinDoc['panels']>): BulletinDoc {
  return { ...doc, panels: { ...doc.panels, ...panels } }
}

export function insertBlock(doc: BulletinDoc, panel: PanelKey, index: number, block: Block) {
  const list = [...doc.panels[panel]]
  list.splice(Math.max(0, Math.min(index, list.length)), 0, block)
  return withPanels(doc, { [panel]: list })
}

export function removeBlock(doc: BulletinDoc, blockId: string) {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  return withPanels(doc, { [found.panel]: doc.panels[found.panel].filter((b) => b.id !== blockId) })
}

export function updateBlock(doc: BulletinDoc, block: Block) {
  const found = findBlock(doc, block.id)
  if (!found) return doc
  const list = [...doc.panels[found.panel]]
  list[found.index] = block
  return withPanels(doc, { [found.panel]: list })
}

export function moveBlock(doc: BulletinDoc, blockId: string, to: BlockLocation) {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const without = removeBlock(doc, blockId)
  return insertBlock(without, to.panel, to.index, found.block)
}

export function shiftBlock(doc: BulletinDoc, blockId: string, delta: -1 | 1) {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  const list = doc.panels[found.panel]
  let target = found.index + delta
  while (target >= 0 && target < list.length && !!list[target].frame !== !!found.block.frame) target += delta
  if (target < 0 || target >= list.length) return doc
  return moveBlock(doc, blockId, { panel: found.panel, index: target })
}

function reId<T>(value: T): T {
  if (Array.isArray(value)) return value.map(reId) as T
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([k, v]) => [k, k === 'id' ? newId() : reId(v)])
    return Object.fromEntries(entries) as T
  }
  return value
}

export function duplicateBlock(doc: BulletinDoc, blockId: string) {
  const found = findBlock(doc, blockId)
  if (!found) return doc
  return insertBlock(doc, found.panel, found.index + 1, reId(found.block))
}

export function setScale(doc: BulletinDoc, panel: PanelKey, scale: number) {
  const clamped = Math.round(Math.max(0.6, Math.min(1.2, scale)) * 100) / 100
  return { ...doc, scale: { ...doc.scale, [panel]: clamped } }
}

export function retargetDoc(doc: BulletinDoc, date: string): BulletinDoc {
  const panels = Object.fromEntries(
    PANEL_KEYS.map((panel) => [
      panel,
      doc.panels[panel].map((block) =>
        block.type === 'cover'
          ? { ...block, dateLabel: koreanDateLabel(date), issueLabel: issueFor(date) }
          : block,
      ),
    ]),
  ) as BulletinDoc['panels']
  return { ...doc, panels }
}
