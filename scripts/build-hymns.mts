import { writeFileSync } from 'node:fs'

import { parseCsv } from './csv.mts'

const HYMN_COUNT = 645
const [csvFile, outFile] = process.argv.slice(2)
if (!csvFile || !outFile) {
  console.error('usage: node scripts/build-hymns.mts <hymns.csv: 장,제목,가사> <out.sql>')
  process.exit(1)
}

const q = (v: string) => `'${v.replace(/'/g, "''")}'`
const hymns = new Map<number, { title: string; lyrics: string }>()
const errors: string[] = []

parseCsv(csvFile).forEach(([no, title = '', lyrics = ''], i) => {
  if (i === 0 && !/^\d+$/.test(no.trim())) return
  if (!no.trim() && !title.trim() && !lyrics.trim()) return
  const n = Number(no.replace(/\D/g, ''))
  if (!Number.isInteger(n) || n < 1 || n > HYMN_COUNT) errors.push(`${i + 1}행: 장수 "${no}"`)
  else if (!title.trim() || !lyrics.trim()) errors.push(`${i + 1}행: ${n}장 제목이나 가사가 비어 있음`)
  else if (hymns.has(n)) errors.push(`${i + 1}행: ${n}장 중복`)
  else hymns.set(n, { title: title.trim(), lyrics: lyrics.replace(/\r\n?/g, '\n').trim() })
})

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}

const values = [...hymns]
  .sort(([a], [b]) => a - b)
  .map(([no, h]) => `  (${no}, ${q(h.title)}, ${q(h.lyrics)})`)
writeFileSync(
  outFile,
  `insert into public.hymns (no, title, lyrics) values\n${values.join(',\n')}\non conflict (no) do update set title = excluded.title, lyrics = excluded.lyrics;\n`,
)
const missing = Array.from({ length: HYMN_COUNT }, (_, i) => i + 1).filter((n) => !hymns.has(n))
console.log(`${hymns.size}곡${missing.length ? `, 빠진 장: ${missing.length}곡` : ''}`)
