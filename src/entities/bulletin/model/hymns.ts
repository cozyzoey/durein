import type { BulletinDoc } from './types'

export const HYMN_COUNT = 645

export function hymnNumber(content: string) {
  const match = content.match(/(\d{1,3})\s*장/)
  const no = match ? Number(match[1]) : 0
  return no >= 1 && no <= HYMN_COUNT ? no : null
}

export function dayHymnNumbers(doc: BulletinDoc) {
  const numbers = doc.panels.day
    .flatMap((b) => (b.type === 'order' ? b.rows : []))
    .filter((r) => r.name.replace(/\s/g, '') === '찬송')
    .map((r) => hymnNumber(r.content))
    .filter((no): no is number => no !== null)
  return [...new Set(numbers)]
}
