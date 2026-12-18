import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [servingDir, volunteerDir, outFile] = process.argv.slice(2)
if (!servingDir || !volunteerDir || !outFile) {
  console.error('usage: node scripts/build-seed.ts <serving-csv-dir> <volunteer-csv-dir> <out.sql>')
  process.exit(1)
}

function parseCsv(path: string) {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`)
const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

const sql: string[] = []

const people = new Map<string, string>()
const NOT_PEOPLE = new Set([
  '가정',
  '다음세대',
  '선교',
  '목사님',
  '부서별',
  '제직',
  '전체',
  '영유아',
  '초등',
  '중등',
  '청년',
  '필드부',
  '방송',
  '음향',
  '주보',
])
function personId(name: string) {
  if (!people.has(name)) people.set(name, randomUUID())
  return people.get(name)!
}
function personTokens(value: string) {
  return value
    .replace(/^\d+:\s*/, '')
    .split(/[/\n,·]+/)
    .map((t) => t.trim().replace(/\s*(기도|목사님)$/, ''))
    .filter((t) => /^[가-힣]{2,4}[ABab]?$/.test(t) && !NOT_PEOPLE.has(t) && !/(부|팀|회|식|절)$/.test(t))
    .map((t) => t.replace(/[ab]$/, (c) => c.toUpperCase()))
}

const units = new Map<string, { id: string; kind: 'team' | 'department' | 'group' }>()
function unitId(name: string, kind: 'team' | 'department' | 'group') {
  if (!units.has(name)) units.set(name, { id: randomUUID(), kind })
  return units.get(name)!.id
}
function normalizeTeam(value: string) {
  const base = value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*팀$/, '')
  return /^[가-힣]{2,3}[AB]?$/.test(base) ? `${base}팀` : null
}
const DEPARTMENTS = ['영유아부', '초등부', '중고등부', '청년부']

type RoleDef = {
  id: string
  board: string
  name: string
  group: string
  dayOffset: number
  weekOffset: number
  scheduled: boolean
  sort: number
  col?: number
}
const roles: RoleDef[] = []
function role(board: string, group: string, name: string, opts: Partial<RoleDef> = {}) {
  const def: RoleDef = {
    id: randomUUID(),
    board,
    name,
    group,
    dayOffset: 0,
    weekOffset: 0,
    scheduled: true,
    sort: (roles.filter((r) => r.board === board).length + 1) * 10,
    ...opts,
  }
  roles.push(def)
  return def
}

const serving = [
  role('serving', '낮예배', '사회', { col: 1, weekOffset: 1 }),
  role('serving', '낮예배', '기도', { col: 2, weekOffset: 1 }),
  role('serving', '낮예배', '성가반주', { col: 3 }),
  role('serving', '낮예배', '찬양', { col: 4 }),
  role('serving', '낮예배', '서브', { col: 5 }),
  role('serving', '낮예배', '반주자', { col: 6 }),
  role('serving', '낮예배', '드럼', { col: 7 }),
  role('serving', '낮예배', '오르간', { col: 8 }),
  role('serving', '낮예배', 'ppt', { col: 9 }),
  role('serving', '오후예배', '사회', { col: 10, weekOffset: 1 }),
  role('serving', '오후예배', '찬양', { col: 11 }),
  role('serving', '오후예배', '반주자', { col: 12 }),
  role('serving', '오후예배', 'ppt', { col: 13 }),
  role('serving', '금요심야기도회', '찬양', { col: 15, dayOffset: -2, weekOffset: 1 }),
  role('serving', '금요심야기도회', '기도인도', { col: 16, dayOffset: -2, weekOffset: 1 }),
  role('serving', '금요심야기도회', '반주자', { col: 17, dayOffset: -2, weekOffset: 1 }),
  role('serving', '금요심야기도회', 'ppt', { col: 18, dayOffset: -2, weekOffset: 1 }),
  role('serving', '교회학교 설교', '영유아부', { col: 19 }),
  role('serving', '교회학교 설교', '초등부', { col: 20 }),
  role('serving', '교회학교 설교', '중고등부', { col: 21 }),
]
const choir = role('serving', '낮예배', '성가대', { scheduled: false })
const fixedRoles = new Map<string, RoleDef>()

const volunteer = {
  '주일예배 안내': role('volunteer', '주일', '주일예배 안내'),
  특송: role('volunteer', '주일', '특송', { weekOffset: 1 }),
  '2층 유아실 청소': role('volunteer', '주일', '2층 유아실 청소'),
  '주일 예배 후 청소': role('volunteer', '주일', '주일 예배 후 청소'),
  '토요일 대청소': role('volunteer', '토요일', '토요일 대청소', { dayOffset: 6 }),
} as Record<string, RoleDef>

type Cell = {
  roleId: string
  date: string
  value: string
  personIds: string[]
  unitId: string | null
  originalUnitId: string | null
  actualDate: string | null
}
const cells = new Map<string, Cell>()
const dates = new Map<string, Map<string, string | null>>([
  ['serving', new Map()],
  ['volunteer', new Map()],
])

function put(board: string, cell: Cell) {
  cells.set(`${cell.roleId}|${cell.date}`, cell)
  if (!dates.get(board)!.has(cell.date)) dates.get(board)!.set(cell.date, null)
}

const SPECIAL_LABELS: Record<string, string> = { '12-25': '성탄절', '12-31': '송구영신', '01-01': '신년' }

const servingTabs: [string, number][] = [
  ['06_24_상반기_섬김일정.csv', 2024],
  ['05_24_하반기_섬김일정.csv', 2024],
  ['03_25_섬김일정.csv', 2025],
  ['01_26_섬김일정.csv', 2026],
]
for (const [file, year] of servingTabs) {
  const rows = parseCsv(join(servingDir, file))
  for (const r of rows.slice(2)) {
    const m = (r[0] ?? '').match(/^\d{4}-(\d{2})-(\d{2})/)
    if (!m) continue
    const date = iso(year, Number(m[1]), Number(m[2]))
    if (weekday(date) !== 0) dates.get('serving')!.set(date, SPECIAL_LABELS[date.slice(5)] ?? null)
    const fm = (r[14] ?? '').match(/^\d{4}-(\d{2})-(\d{2})/)
    const friday = fm
      ? iso(Number(m[1]) === 1 && Number(fm[1]) === 12 ? year - 1 : year, Number(fm[1]), Number(fm[2]))
      : null
    for (const def of serving) {
      const value = (r[def.col!] ?? '').trim()
      if (!value) continue
      const expected = addDays(date, def.dayOffset)
      put('serving', {
        roleId: def.id,
        date,
        value,
        personIds: personTokens(value).map(personId),
        unitId: DEPARTMENTS.includes(value) ? unitId(value, 'department') : null,
        originalUnitId: null,
        actualDate: def.dayOffset !== 0 && friday && friday !== expected ? friday : null,
      })
    }
  }
}

const candidates: {
  roleId: string
  personId?: string
  unitId?: string
  label?: string
  position: number
  from: string
  to: string | null
}[] = []
const memberships: { unitId: string; personId: string; from: string; to: string | null }[] = []
const poolTabs: [string, string, string | null][] = [
  ['07_24_섬김별_담당자.csv', '2024-01-01', '2024-12-31'],
  ['04_25_섬김별_담당자.csv', '2025-01-01', '2025-12-31'],
  ['02_26_섬김별_담당자.csv', '2026-01-01', null],
]
for (const [file, from, to] of poolTabs) {
  const rows = parseCsv(join(servingDir, file))
  const groupRow = rows[0]
  const nameRow = rows[1]
  let group = ''
  const columns = nameRow.map((name, i) => {
    if (groupRow[i]?.trim()) group = groupRow[i].trim()
    return { group, name: name.trim() }
  })
  for (let i = 0; i < columns.length; i++) {
    const { group: g, name } = columns[i]
    if (!name) continue
    const values = rows.slice(2).map((r) => (r[i] ?? '').trim())
    if (g === '주일 고정 섬김') {
      const pairs: [string, string][] = [[name, nameRow[i + 1]?.trim() ?? '']]
      for (const r of rows.slice(2)) if ((r[i] ?? '').trim()) pairs.push([(r[i] ?? '').trim(), (r[i + 1] ?? '').trim()])
      for (const [duty, holders] of pairs) {
        if (!duty) continue
        if (!fixedRoles.has(duty)) fixedRoles.set(duty, role('serving', '주일 고정 섬김', duty, { scheduled: false }))
        personTokens(holders).forEach((p, position) =>
          candidates.push({ roleId: fixedRoles.get(duty)!.id, personId: personId(p), position, from, to }),
        )
      }
      i++
      continue
    }
    if (g === '다음세대부 교사') {
      const dept = name === '중고등부' || name === '초등부' || name === '영유아부' ? name : null
      if (!dept) continue
      const uid = unitId(dept, 'department')
      values.flatMap(personTokens).forEach((p) => memberships.push({ unitId: uid, personId: personId(p), from, to }))
      continue
    }
    const target =
      name === '성가대'
        ? choir
        : serving.find(
            (d) => d.group === g && d.name === (name === '기도' && g === '금요심야기도회' ? '기도인도' : name),
          )
    if (!target) continue
    let position = 0
    for (const value of values) {
      if (!value) continue
      if (value === '제직 전체')
        candidates.push({ roleId: target.id, unitId: unitId('제직 전체', 'group'), position: position++, from, to })
      else if (value === '부서별')
        candidates.push({ roleId: target.id, label: '부서별', position: position++, from, to })
      else
        for (const p of personTokens(value))
          candidates.push({ roleId: target.id, personId: personId(p), position: position++, from, to })
    }
  }
}

function volunteerValue(raw: string) {
  const value = raw.trim().replace(/\s+/g, ' ')
  const paren = value.match(/^(.+?)\((.+)\)$/)
  if (paren && normalizeTeam(paren[1]) && normalizeTeam(paren[2])) {
    const actual = normalizeTeam(paren[1])!
    const original = normalizeTeam(paren[2])!
    return { value: `${actual}(${original})`, unit: unitId(actual, 'team'), original: unitId(original, 'team') }
  }
  if (DEPARTMENTS.includes(value)) return { value, unit: unitId(value, 'department'), original: null }
  const team = normalizeTeam(value)
  if (team && !/^\(/.test(value) && !['노방전도', '거리찬양', '추석연휴'].includes(value)) {
    return { value: team, unit: unitId(team, 'team'), original: null }
  }
  return { value, unit: null, original: null }
}

for (const file of ['01_상반기.csv', '02_하반기.csv']) {
  const rows = parseCsv(join(volunteerDir, file))
  let sunday: string | null = null
  for (const r of rows) {
    const label = (r[0] ?? '').trim()
    if (!label) {
      const m = (r[1] ?? '').match(/(\d{1,2})\/(\d{1,2})/)
      sunday = m ? iso(2026, Number(m[1]), Number(m[2])) : null
      if (sunday && weekday(sunday) !== 0) sunday = null
      continue
    }
    if (!sunday) continue
    const def = volunteer[label]
    if (!def) continue
    const raw = (label === '토요일 대청소' ? r[2] : r[1]) ?? ''
    if (!raw.trim()) continue
    const parsed = volunteerValue(raw)
    put('volunteer', {
      roleId: def.id,
      date: sunday,
      value: parsed.value,
      personIds: [],
      unitId: parsed.unit,
      originalUnitId: parsed.original,
      actualDate: null,
    })
  }
}

for (const [name, { id, kind }] of units) {
  sql.push(`insert into public.units (id, kind, sort) values (${q(id)}, ${q(kind)}, 0);`)
  sql.push(`insert into public.unit_names (unit_id, name) values (${q(id)}, ${q(name)});`)
}
const peopleRows = [...people.entries()].map(([name, id]) => `(${q(id)}, ${q(name)})`)
if (peopleRows.length) sql.push(`insert into public.people (id, name) values\n${peopleRows.join(',\n')};`)
for (const m of memberships)
  sql.push(
    `insert into public.unit_members (unit_id, person_id, valid_from, valid_to) values (${q(m.unitId)}, ${q(m.personId)}, ${q(m.from)}, ${q(m.to)});`,
  )
const roleRows = roles.map(
  (r) =>
    `(${q(r.id)}, ${q(r.board)}, ${q(r.name)}, ${q(r.group)}, ${r.dayOffset}, ${r.weekOffset}, ${r.scheduled}, ${r.sort})`,
)
sql.push(
  `insert into public.duty_roles (id, board_id, name, group_name, day_offset, bulletin_week_offset, scheduled, sort) values\n${roleRows.join(',\n')};`,
)
const candRows = candidates.map(
  (c) => `(${q(c.roleId)}, ${q(c.personId)}, ${q(c.unitId)}, ${q(c.label)}, ${c.position}, ${q(c.from)}, ${q(c.to)})`,
)
if (candRows.length)
  sql.push(
    `insert into public.duty_role_candidates (role_id, person_id, unit_id, label, position, valid_from, valid_to) values\n${candRows.join(',\n')};`,
  )
for (const [board, map] of dates) {
  const rows = [...map.entries()].map(([date, label]) => `(${q(board)}, ${q(date)}, ${q(label)})`)
  if (rows.length) sql.push(`insert into public.duty_dates (board_id, date, label) values\n${rows.join(',\n')};`)
}
sql.push(
  `select set_config('app.change_source', 'import', true), set_config('app.change_set', ${q(randomUUID())}, true), set_config('app.change_reason', '기존 엑셀·구글 시트에서 가져오기', true);`,
)
const cellRows = [...cells.values()].map(
  (c) =>
    `(${q(c.roleId)}, ${q(c.date)}, ${q(c.value)}, ${c.personIds.length ? `array[${c.personIds.map(q).join(',')}]::uuid[]` : `'{}'`}, ${q(c.unitId)}, ${q(c.originalUnitId)}, ${q(c.actualDate)})`,
)
sql.push(
  `insert into public.duty_assignments (role_id, date, value, person_ids, unit_id, original_unit_id, actual_date) values\n${cellRows.join(',\n')};`,
)
sql.push(`update public.duty_dates set status = 'published', published_at = now();`)

writeFileSync(outFile, `begin;\n${sql.join('\n')}\ncommit;\n`)
console.log(
  JSON.stringify({
    people: people.size,
    units: units.size,
    roles: roles.length,
    candidates: candidates.length,
    memberships: memberships.length,
    cells: cells.size,
    servingDates: dates.get('serving')!.size,
    volunteerDates: dates.get('volunteer')!.size,
  }),
)

const dayZero = Date.UTC(2020, 0, 1)
const dayIndex = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - dayZero) / 86400000)
const personIndex = new Map([...people.values()].map((id, i) => [id, i]))
const unitIndex = new Map([...units.values()].map((u, i) => [u.id, i]))
const roleIndex = new Map(roles.map((r, i) => [r.id, i]))
const ux = (id: string | null | undefined) => (id ? unitIndex.get(id)! : -1)
const compact: Record<string, unknown[]> = {
  P: [...people.keys()],
  U: [...units.entries()].map(([name, u]) => [name, u.kind]),
  R: roles.map((r) => [r.board, r.name, r.group, r.dayOffset, r.weekOffset, r.scheduled ? 1 : 0, r.sort]),
  M: memberships.map((m) => [unitIndex.get(m.unitId), personIndex.get(m.personId), m.from, m.to]),
  C: candidates.map((c) => [
    roleIndex.get(c.roleId),
    c.personId ? 'p' : c.unitId ? 'u' : 'l',
    c.personId ? personIndex.get(c.personId) : c.unitId ? unitIndex.get(c.unitId) : c.label,
    c.position,
    c.from,
    c.to,
  ]),
  D: [...dates.entries()].flatMap(([board, map]) => [...map.entries()].map(([date, label]) => [board, date, label])),
}
const personNames = [...people.keys()]
const cellList = [...cells.values()].map((c) => {
  const pids = c.personIds.map((id) => personIndex.get(id)!)
  const derived = pids.length > 0 && pids.map((i) => personNames[i]).join('/') === c.value
  const row: unknown[] = [roleIndex.get(c.roleId), dayIndex(c.date), derived ? pids : c.value]
  if (!derived && pids.length) row.push(pids)
  else if (c.unitId || c.originalUnitId || c.actualDate) row.push(0)
  if (c.unitId || c.originalUnitId || c.actualDate)
    row.push(ux(c.unitId), ux(c.originalUnitId), c.actualDate ? dayIndex(c.actualDate) : -1)
  return row
})
const chunk = 1400
for (let i = 0; i < cellList.length; i += chunk) compact[`X${i / chunk}`] = cellList.slice(i, i + chunk)
const compactFile = outFile.replace(/\.sql$/, '') + '.compact.json'
writeFileSync(compactFile, JSON.stringify(compact))
