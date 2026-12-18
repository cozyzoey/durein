export type Hymn = { no: number; title: string; lyrics: string }

export function hymnStanzas(lyrics: string) {
  let verse = 0
  return lyrics
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text) => {
      const refrain = text.match(/^후렴\s*[:.)]?\s*/)
      if (refrain) return { label: '후렴', text: text.slice(refrain[0].length) }
      verse += 1
      return { label: String(verse), text }
    })
}
