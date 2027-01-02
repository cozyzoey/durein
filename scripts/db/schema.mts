import { readFileSync, writeFileSync } from 'node:fs'

import { rows, supabase } from './sql.mts'

type Column = { name: string; type: string; required: boolean; ref: string | null }
type Table = { name: string; comment: string | null; columns: Column[]; policies: string[] }
type Fn = { name: string; args: string; result: string }

const TABLES = `
  select c.relname as name, obj_description(c.oid) as comment,
    (select json_agg(json_build_object(
        'name', a.attname, 'type', format_type(a.atttypid, a.atttypmod), 'required', a.attnotnull,
        'ref', (select string_agg(f.confrelid::regclass::text, ', ' order by f.conname) from pg_constraint f
          where f.contype = 'f' and f.conrelid = c.oid and a.attnum = any (f.conkey))
      ) order by a.attnum)
      from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns,
    (select coalesce(json_agg(p.policyname || ' (' || lower(p.cmd) || ')' order by p.policyname), '[]')
      from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by c.relname`

const FUNCTIONS = `
  select p.proname as name, pg_get_function_identity_arguments(p.oid) as args, pg_get_function_result(p.oid) as result
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'trigger'::regtype
  order by p.proname, 2`

function describeTable({ name, comment, columns, policies }: Table) {
  const lines = columns.map(
    (c) => `| ${c.name} | ${c.type} | ${c.required ? '필수' : ''} | ${c.ref?.replace(/^public\./, '') ?? ''} |`,
  )
  return [
    `### ${name}`,
    '',
    comment ?? '설명 없음',
    '',
    '| 칸 | 형식 | 필수 | 참조 |',
    '| --- | --- | --- | --- |',
    ...lines,
    '',
    `권한 규칙: ${policies.join(', ') || '없음'}`,
    '',
  ]
}

function describeSchema() {
  const tables = rows<Table>(TABLES)
  const functions = rows<Fn>(FUNCTIONS)
  return [
    '# DB 스키마',
    '',
    '`pnpm db:schema`가 마이그레이션에서 만드는 파일이다. 직접 고치지 않는다.',
    '',
    '## 테이블 목록',
    '',
    ...tables.map((t) => `- [${t.name}](#${t.name}): ${t.comment ?? '설명 없음'}`),
    '',
    '## 테이블',
    '',
    ...tables.flatMap(describeTable),
    '## 함수',
    '',
    '`net` 스키마를 API에 공개하거나 일반 사용자(`anon`, `authenticated`)가 부를 수 있는 동적 SQL 함수를 만들면 웹훅 주소가 드러난다.',
    '',
    ...functions.map((f) => `- \`${f.name}(${f.args})\` → \`${f.result}\``),
    '',
  ].join('\n')
}

const files = {
  'supabase/SCHEMA.md': describeSchema(),
  'supabase/schema.sql': supabase('db', 'dump', '--schema', 'public'),
  'packages/platform/src/database.types.ts': supabase('gen', 'types', '--schema', 'public'),
}

if (process.argv.includes('--check')) {
  const stale = Object.entries(files).filter(([path, body]) => readFileSync(path, 'utf8') !== body)
  for (const [path] of stale) console.error(`${path} 파일이 마이그레이션과 달라요. pnpm db:schema를 실행해 주세요.`)
  if (stale.length) process.exit(1)
} else {
  for (const [path, body] of Object.entries(files)) writeFileSync(path, body)
}
