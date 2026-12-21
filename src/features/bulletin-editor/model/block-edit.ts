import { newId } from '@/entities/bulletin/model/ids'
import type { Block } from '@/entities/bulletin/model/types'

export type Path = (string | number)[]

type Tree = Record<string | number, unknown>

export function getIn(value: unknown, path: Path): unknown {
  return path.reduce<unknown>((node, key) => (node == null ? undefined : (node as Tree)[key]), value)
}

export function setIn<T>(value: T, path: Path, next: unknown): T {
  if (path.length === 0) return next as T
  const [key, ...rest] = path
  const node = value as Tree
  const child = setIn(node?.[key], rest, next)
  if (Array.isArray(value)) {
    const copy = [...value]
    copy[key as number] = child
    return copy as T
  }
  return { ...node, [key]: child } as T
}

const ROW_TEMPLATES: Record<string, () => Record<string, unknown>> = {
  'order.rows': () => ({ stand: false, name: '', content: '', by: '' }),
  'news.items': () => ({ text: '' }),
  'schedule.rows': () => ({ name: '', time: '', place: '' }),
  'roster.rows': () => ({ role: '', d1: '', p1: '', d2: '', p2: '' }),
}

export function canAddRow(block: Block, list: string) {
  return `${block.type}.${list}` in ROW_TEMPLATES
}

export function insertRow(block: Block, list: string, index: number): Block {
  const make = ROW_TEMPLATES[`${block.type}.${list}`]
  const rows = getIn(block, [list])
  if (!make || !Array.isArray(rows)) return block
  const copy = [...rows]
  copy.splice(index, 0, { id: newId(), ...make() })
  return setIn(block, [list], copy)
}

export function removeRow(block: Block, list: string, index: number): Block {
  const rows = getIn(block, [list])
  if (!Array.isArray(rows) || rows.length <= 1) return block
  return setIn(
    block,
    [list],
    rows.filter((_, i) => i !== index),
  )
}

export function rowIsEmpty(block: Block, list: string, index: number) {
  const row = getIn(block, [list, index])
  if (!row || typeof row !== 'object') return false
  return Object.entries(row).every(([key, v]) => key === 'id' || v === '' || v === false)
}
