import { appendFileSync, readdirSync, readFileSync } from 'node:fs'

import { rows, run, sql } from './sql.mts'

const DIR = 'supabase/migrations'
const base = process.argv[2] ?? 'origin/main'
const body = process.env.PR_BODY ?? ''
const problems: string[] = []
const notes: string[] = []

const SNAPSHOT = `
  select 'public 테이블 ' || c.relname as item from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  union all select '칸 ' || c.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod)
    from pg_class c join pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
  union all select '보관 테이블 ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'archive' and c.relkind in ('r', 'p')
  union all select '권한 규칙 ' || tablename || ' ' || policyname from pg_policies where schemaname = 'public'
  union all select '함수 ' || p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace`

const GRANTS = `
  select c.relname as name, coalesce(c.relacl::text, '') as acl from pg_class c
    where c.relnamespace in ('public'::regnamespace, 'auth'::regnamespace) and c.relkind in ('r', 'p', 'v', 'S')
  union all select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', coalesce(p.proacl::text, '')
    from pg_proc p where p.pronamespace in ('public'::regnamespace, 'auth'::regnamespace)
  union all select 'schema ' || nspname, coalesce(nspacl::text, '') from pg_namespace
  union all select 'default ' || oid, defaclacl::text from pg_default_acl`

function grants() {
  return new Map(rows<{ name: string; acl: string }>(GRANTS).map((row) => [row.name, row.acl]))
}

function snapshot() {
  return new Set(rows<{ item: string }>(SNAPSHOT).map((row) => row.item))
}

function versionOf(file: string) {
  return file.split('_')[0]
}

function moduleOf(file: string) {
  return file.match(/^\d+_([a-z]+)__/)?.[1]
}

function errorLine(error: unknown) {
  const text = String((error as { stderr?: string }).stderr ?? error)
  return text.split('\n').find((line) => line.includes('ERROR')) ?? text.trim()
}

function runsAsModule(module: string, body: string) {
  sql(
    `
    drop role if exists module_ci;
    create role module_ci login;
    grant usage, create on schema public to module_ci;
    grant usage, create on schema archive to module_ci;
    grant usage on schema auth to module_ci;
    grant references on all tables in schema public to module_ci;
    grant references on auth.users to module_ci;
    do $$ declare t regclass; begin
      for t in select oid::regclass from pg_class where relnamespace = 'public'::regnamespace
        and relkind in ('r', 'p') and starts_with(relname, '${module}_')
      loop execute format('alter table %s owner to module_ci', t); end loop;
    end $$;`,
    'supabase_admin',
  )
  try {
    sql(`begin;\n${body}\n;rollback;`, 'module_ci')
    return null
  } catch (error) {
    return errorLine(error)
  } finally {
    sql(`reassign owned by module_ci to postgres; drop owned by module_ci; drop role module_ci;`, 'supabase_admin')
  }
}

function deletesRows(body: string) {
  const outsideFunctions = body.replace(/create\s+(or\s+replace\s+)?function[\s\S]*?(\$\w*\$)[\s\S]*?\2/gi, '')
  return /\b(delete\s+from|truncate\s+(table\s+)?[\w".]+\s*(;|cascade|restart))/i.test(outsideFunctions)
}

function checkFile(file: string) {
  const text = readFileSync(`${DIR}/${file}`, 'utf8')
  const module = moduleOf(file)
  const denied = module ? runsAsModule(module, text) : '공용 파일'
  const before = snapshot()
  const grantsBefore = grants()
  try {
    sql(`begin;\n${text}\n;commit;`)
  } catch (error) {
    problems.push(`${file}: 실행하지 못했어요. ${errorLine(error)}`)
    return
  }
  const after = snapshot()
  const added = [...after].filter((item) => !before.has(item))
  const removed = [...before].filter((item) => !after.has(item))
  const destructive = removed.some((item) => /^(public 테이블|칸|보관 테이블)/.test(item)) || deletesRows(text)
  const grantsAfter = grants()
  const regranted = [...grantsBefore]
    .filter(([name, acl]) => grantsAfter.has(name) && grantsAfter.get(name) !== acl && !name.startsWith(`${module}_`))
    .map(([name]) => name)
  const shared = denied !== null || regranted.length > 0

  notes.push(
    `### ${file}`,
    '',
    `- 종류: ${shared ? '공용 변경' : `${module} 메뉴 변경`}${destructive ? ', 삭제 포함' : ''}`,
  )
  if (module && denied) notes.push(`- 메뉴 권한으로 실행하지 못한 이유: ${denied}`)
  notes.push(...regranted.map((name) => `- 접근 권한 변경: ${name}`))
  notes.push(...added.map((item) => `- 추가: ${item}`), ...removed.map((item) => `- 삭제: ${item}`), '')

  for (const item of removed.filter((line) => line.startsWith('public 테이블 '))) {
    const table = item.replace('public 테이블 ', '')
    if (!after.has(`보관 테이블 ${table}`))
      problems.push(`${file}: ${table} 테이블은 바로 지우지 말고 archive 스키마로 옮겨 주세요.`)
  }
  for (const item of added.filter((line) => line.startsWith('public 테이블 '))) {
    const table = item.replace('public 테이블 ', '')
    if (module && !table.startsWith(`${module}_`))
      problems.push(`${file}: ${table} 테이블 이름은 ${module}_로 시작해야 해요.`)
  }
  if (shared && !/영향받는 메뉴:[ \t]*\S/.test(body))
    problems.push(`${file}: 공용 변경이에요. PR 설명의 "영향받는 메뉴:"를 채워 주세요.`)
  if (destructive && !/삭제 이유:[ \t]*\S/.test(body))
    problems.push(`${file}: 삭제나 형식 변경이 있어요. PR 설명의 "삭제 이유:"를 채워 주세요.`)
}

const changes = run('git', ['diff', '--name-status', '-M100%', `${base}...HEAD`, '--', DIR])
  .split('\n')
  .filter(Boolean)
  .map((line) => line.split('\t'))
const files = readdirSync(DIR).filter((file) => file.endsWith('.sql'))
const fresh = changes
  .filter(([status]) => status === 'A')
  .map(([, path]) => path.replace(`${DIR}/`, ''))
  .sort()
const last = files
  .filter((file) => !fresh.includes(file))
  .map(versionOf)
  .sort()
  .at(-1)!

for (const [status, path] of changes) {
  if (status === 'M' || status === 'D') problems.push(`${path}: 이미 적용한 파일은 고치거나 지울 수 없어요.`)
}
for (const file of fresh) {
  if (versionOf(file) <= last) problems.push(`${file}: 번호가 ${last}보다 커야 해요. 새 번호로 바꿔 주세요.`)
}

if (fresh.length && !problems.length) {
  run('pnpm', ['exec', 'supabase', 'db', 'reset', '--no-seed', '--version', last])
  for (const file of fresh) checkFile(file)
}

const unsafe = rows<{ name: string; rls: boolean; described: boolean }>(`
  select relname as name, relrowsecurity as rls, coalesce(obj_description(oid) ~ '^\\[.+\\] .+', false) as described
  from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`)
for (const { name, rls, described } of unsafe) {
  if (!rls) problems.push(`${name}: 행 단위 권한(RLS)을 켜 주세요.`)
  if (!described) problems.push(`${name}: comment on table로 "[담당 메뉴] 설명"을 적어 주세요.`)
}

const report = [
  '## DB 변경 검사',
  '',
  ...(notes.length ? notes : ['DB 변경이 없어요.', '']),
  ...(problems.length ? ['### 고칠 것', '', ...problems.map((line) => `- ${line}`)] : ['문제가 없어요.']),
  '',
].join('\n')
console.log(report)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
if (problems.length) process.exit(1)
