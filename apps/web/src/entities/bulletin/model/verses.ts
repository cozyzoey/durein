export function splitVerses(input: string) {
  const textValue = input.replace(/\r\n?/g, '\n').trim()
  if (!textValue) return ''
  const flat = textValue.replace(/\s*\n\s*/g, ' ')
  const first = flat.match(/^(\d{1,3})\s*/)
  if (!first) return textValue
  let expected = Number(first[1])
  const out: string[] = []
  let cursor = 0
  while (cursor < flat.length) {
    const marker = new RegExp(`(^|\\s)${expected}\\s+`, 'g')
    marker.lastIndex = cursor
    const hit = marker.exec(flat)
    if (!hit || (out.length > 0 && hit.index < cursor)) break
    if (out.length > 0) {
      out[out.length - 1] = out[out.length - 1] + flat.slice(cursor, hit.index)
    }
    const start = hit.index + hit[0].length
    out.push(`${expected} `)
    cursor = start
    expected += 1
  }
  if (out.length === 0) return textValue
  out[out.length - 1] = out[out.length - 1] + flat.slice(cursor)
  return out.map((line) => line.trim()).join('\n')
}

export function parseVerseLines(verses: string) {
  return verses
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(\d{1,3})\s+(.*)$/)
      return match ? { no: match[1], text: match[2] } : { no: '', text: line }
    })
}
