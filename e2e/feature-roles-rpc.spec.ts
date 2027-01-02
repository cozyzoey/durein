import type { Page } from '@playwright/test'

import {
  expect,
  holdSql,
  logIn,
  newEmail,
  readAccessToken,
  readJson,
  resetBoards,
  type Role,
  runSql,
  SUPABASE_URL,
  test,
  waitingForLock,
  week,
} from './helpers.ts'

const FEATURES = {
  serving: 'serving:editor',
  volunteer: 'volunteer:editor',
  people: 'people:editor',
  bulletin: 'bulletin:editor',
  accounts: 'accounts:admin',
}
type Feature = keyof typeof FEATURES
type Attempt = { name: string; needs: Feature[] | 'everyone' | 'nobody'; sql: string }

const ALL = Object.keys(FEATURES) as Feature[]
const EDITOR = ALL.filter((feature) => feature !== 'accounts')
const DATE = week(20)
const OPEN_DATE = week(21)

test.afterEach(() => {
  resetBoards()
  runSql(
    `begin;
    set local storage.allow_delete_query = 'true';
    delete from auth.users where email like 'feature-%';
    delete from public.duty_roles where name like '권한 시험 %';
    delete from public.assignment_changes where role_name = '지운 역할' or role_name like '권한 시험 %';
    delete from public.roster_cron_runs where run_date = :'date';
    delete from public.generation_runs where rule_spec_id in (select id from public.rule_specs where name = '권한 시험');
    delete from public.rule_specs where name = '권한 시험';
    delete from public.bulletins where date >= '2100-01-01';
    delete from public.bulletin_templates where name = '권한 시험';
    delete from public.feedback where content = '권한 시험';
    delete from public.units where id in (select unit_id from public.unit_names where name = '권한시험팀');
    delete from public.people where name in ('권한시험', '권한시험둘', '연결시험');
    delete from storage.objects where name like 'old-%.pdf';
    commit;`,
    { date: DATE },
  )
})

function addUser(role: Role, modules: string[] = []) {
  const id = runSql(
    `insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', :'email', now(), now())
      returning id;`,
    { email: newEmail('feature') },
  )
  setRole(id, role)
  giveRoles(id, modules)
  return id
}

function setRole(id: string, role: Role) {
  runSql(`update public.profiles set role = :'role', updated_at = now() where id = :'id';`, { id, role })
}

function giveRoles(id: string, modules: string[]) {
  runSql(
    `insert into public.module_members (user_id, module, role)
      select :'id', split_part(given, ':', 1), split_part(given, ':', 2)
      from jsonb_array_elements_text(:'modules') given on conflict do nothing;`,
    { id, modules: JSON.stringify(modules) },
  )
}

function rolesOf(id: string) {
  return readJson<{ role: string }>(
    `select module || ':' || role as role from public.module_members where user_id = :'id' order by 1`,
    { id },
  ).map(({ role }) => role)
}

function summaryOf(id: string) {
  return runSql(`select role from public.profiles where id = :'id';`, { id })
}

const rolesFor = (features: Feature[]) => features.map((feature) => FEATURES[feature]).sort()

function tryAndUndo(user: string | null, attempts: Pick<Attempt, 'name' | 'sql'>[]) {
  const claims = user ? { sub: user, role: 'authenticated' } : { role: 'anon' }
  const found = runSql(
    `select set_config('request.jwt.claims', :'claims', false) \\g /dev/null
    set role ${claims.role};
    create function pg_temp.attempt(statement text) returns text language plpgsql as $$
    declare v_rows integer;
    begin
      execute statement;
      get diagnostics v_rows = row_count;
      raise exception using errcode = 'P0999', message = v_rows::text;
    exception
      when sqlstate 'P0999' then return sqlerrm;
      when others then return sqlstate;
    end $$;
    select json_object_agg(a ->> 'name', pg_temp.attempt(a ->> 'sql')) from jsonb_array_elements(:'attempts') a;`,
    { claims: JSON.stringify(claims), attempts: JSON.stringify(attempts) },
  )
  return JSON.parse(found) as Record<string, string>
}

function isDone(result: string) {
  if (result === '0' || result === '42501') return false
  expect(result, '줄 수나 42501이 아닌 결과는 시험 문장의 오류다').toMatch(/^\d{1,4}$/)
  return true
}

function addRows() {
  return JSON.parse(
    runSql(
      `create temporary table ids (name text, id uuid);
      with added as (
        insert into public.duty_roles (board_id, name, group_name, sort)
          select board, '권한 시험 ' || gen_random_uuid(), '추가', 2000 from unnest(array['serving', 'volunteer']) board
          returning board_id, id
      ) insert into ids select board_id, id from added;
      with added as (insert into public.people (name) values ('권한시험') returning id)
        insert into ids select 'person', id from added;
      with added as (insert into public.people (name) values ('권한시험둘') returning id)
        insert into ids select 'free_person', id from added;
      with added as (insert into public.units (kind) values ('team') returning id)
        insert into ids select 'unit', id from added;
      with added as (insert into public.units (kind) values ('team') returning id)
        insert into ids select 'free_unit', id from added;
      with added as (insert into public.units (kind) values ('team') returning id)
        insert into ids select 'assigned_unit', id from added;
      insert into public.unit_names (unit_id, name, valid_from)
        select id, '권한시험팀', '2000-01-01' from ids where name like '%unit';
      insert into public.unit_members (unit_id, person_id)
        select u.id, p.id from ids u, ids p where u.name = 'unit' and p.name = 'person';
      insert into public.people_private (person_id, phone) select id, '010' from ids where name = 'person';
      with added as (
        insert into public.duty_role_candidates (role_id, person_id)
          select r.id, p.id from ids r, ids p where r.name in ('serving', 'volunteer') and p.name = 'person'
          returning role_id, id
      ) insert into ids select r.name || '_candidate', a.id from added a join ids r on r.id = a.role_id;
      insert into public.duty_role_candidates (role_id, unit_id)
        select r.id, u.id from ids r, ids u where r.name = 'serving' and u.name = 'unit';
      insert into public.candidate_absences (candidate_id, date_from, date_to)
        select id, :'date', :'date' from ids where name like '%_candidate';
      insert into public.duty_dates (board_id, date) values ('serving', :'date'), ('volunteer', :'date')
        on conflict do nothing;
      insert into public.duty_assignments (role_id, date, value, unit_id)
        select r.id, :'date', '시험', u.id from ids r, ids u
        where r.name in ('serving', 'volunteer') and u.name = 'assigned_unit';
      insert into public.roster_cron_runs (run_date, board_id, status)
        values (:'date', 'serving', 'nothing'), (:'date', 'volunteer', 'nothing'), (:'date', null, 'failed');
      insert into public.assignment_changes (board_id, role_name, date, op)
        values ('', '지운 역할', :'date', 'delete');
      with added as (
        insert into public.rule_specs (board_id, name, version, spec, engine_version)
          select board, '권한 시험', (random() * 1e9)::int, '{}', '1' from unnest(array['serving', 'volunteer']) board
          returning board_id, id
      ) insert into ids select board_id || '_spec', id from added;
      insert into public.generation_runs (rule_spec_id, board_id, range_from, range_to, roster, calendar, carry_in, seed, engine_version, result)
        select id, split_part(name, '_', 1), :'date', :'date', '{}', '{}', '{}', '1', '1', '{}' from ids where name like '%_spec';
      with added as (
        insert into public.bulletins (date) values (date '2100-01-01' + (random() * 300000)::int) returning id
      ) insert into ids select 'bulletin', id from added;
      insert into public.bulletin_drafts (bulletin_id, doc) select id, '{}' from ids where name = 'bulletin';
      with added as (
        insert into public.bulletin_versions (bulletin_id, version_no, doc)
          select id, 1, '{}' from ids where name = 'bulletin' returning id
      ) insert into ids select 'version', id from added;
      with added as (insert into public.bulletin_templates (name, doc) values ('권한 시험', '{}') returning id)
        insert into ids select 'template', id from added;
      with added as (
        insert into public.bulletins (date, status) values (date '2100-01-01' + 300000 + (random() * 300000)::int, 'published')
          returning id
      ) insert into ids select 'open_bulletin', id from added;
      insert into public.duty_dates (board_id, date, status) values ('serving', :'open_date', 'published')
        on conflict (board_id, date) do update set status = 'published';
      insert into public.duty_assignments (role_id, date, value)
        select id, :'open_date', '공개' from ids where name = 'serving';
      with added as (insert into public.feedback (content) values ('권한 시험') returning id)
        insert into ids select 'feedback', id from added;
      insert into storage.objects (bucket_id, name)
        values ('bulletin-pdfs', :'pdf'), ('bulletin-images', :'pdf');
      select json_object_agg(name, id) from ids;`,
      { date: DATE, open_date: OPEN_DATE, pdf: `${newEmail('old')}.pdf` },
    ),
  ) as Record<string, string>
}

function cell(roleId: string, value = '새 이름') {
  return { role_id: roleId, date: DATE, value }
}

const callSql = (name: string, items: object[]) => `select public.${name}('${JSON.stringify(items)}'::jsonb)`

function boardAttempts(board: 'serving' | 'volunteer', ids: Record<string, string>): Attempt[] {
  const [role, candidate] = [ids[board], ids[`${board}_candidate`]]
  const other = board === 'serving' ? 'volunteer' : 'serving'
  const run = `insert into public.generation_runs (board_id, range_from, range_to, roster, calendar, carry_in, seed, engine_version, result)
    values ('${board}', '${DATE}', '${DATE}', '{}', '{}', '{}', '1', '1', '{}')`
  const mine = {
    '역할 추가': `insert into public.duty_roles (board_id, name) values ('${board}', '새 역할')`,
    '역할 고치기': `update public.duty_roles set sort = 1 where id = '${role}'`,
    '역할 지우기': `delete from public.duty_roles where id = '${role}'`,
    '날짜 추가': `insert into public.duty_dates (board_id, date) values ('${board}', '2099-01-04')`,
    '날짜 고치기': `update public.duty_dates set label = '시험' where board_id = '${board}' and date = '${DATE}'`,
    '날짜 지우기': `delete from public.duty_dates where board_id = '${board}' and date = '${DATE}'`,
    '후보 추가': `insert into public.duty_role_candidates (role_id, label) values ('${role}', '새 후보')`,
    '후보 고치기': `update public.duty_role_candidates set position = 9 where id = '${candidate}'`,
    '후보 지우기': `delete from public.duty_role_candidates where id = '${candidate}'`,
    '쉬는 기간 추가': `insert into public.candidate_absences (candidate_id, date_from, date_to) values ('${candidate}', '${DATE}', '${DATE}')`,
    '쉬는 기간 읽기': `select 1 from public.candidate_absences where candidate_id = '${candidate}'`,
    '쉬는 기간 지우기': `delete from public.candidate_absences where candidate_id = '${candidate}'`,
    '공개 전 칸 읽기': `select 1 from public.duty_assignments where role_id = '${role}' and date = '${DATE}'`,
    '칸 직접 추가': `insert into public.duty_assignments (role_id, date, value) values ('${role}', '2099-01-04', '직접')`,
    '칸 직접 고치기': `update public.duty_assignments set value = '직접' where role_id = '${role}' and date = '${DATE}'`,
    '칸 직접 지우기': `delete from public.duty_assignments where role_id = '${role}'`,
    '칸 저장': callSql('save_assignments', [cell(role)]),
    '칸 비우기': callSql('save_assignments', [cell(role, '')]),
    '옛 함수로 칸 저장': callSql('set_assignments', [cell(role)]),
    '옛 함수로 칸 비우기': callSql('set_assignments', [cell(role, '')]),
    공개: `select public.set_duty_dates_status('${board}', array['${DATE}']::date[], 'published')`,
    '채운 날짜 공개': `select public.publish_filled_dates('${board}', array['${DATE}']::date[], '${DATE}', '${DATE}')`,
    '규칙 문서 추가': `insert into public.rule_documents (board_id, version, body) values ('${board}', 999999, '시험')`,
    '옛 규칙 추가': `insert into public.rule_specs (board_id, name, version, spec, engine_version) values ('${board}', '시험', 999999, '{}', '1')`,
    '옛 규칙 읽기': `select 1 from public.rule_specs where id = '${ids[`${board}_spec`]}'`,
    '실행 기록 추가': run,
    '실행 기록 읽기': `select 1 from public.generation_runs where rule_spec_id = '${ids[`${board}_spec`]}'`,
    '실행 기록 고치기': `update public.generation_runs set applied_change_set = gen_random_uuid() where rule_spec_id = '${ids[`${board}_spec`]}'`,
    '자동 배정 기록 읽기': `select 1 from public.roster_cron_runs where board_id = '${board}' limit 1`,
    '공개 전 변경 기록 읽기': `select 1 from public.assignment_changes where role_id = '${role}' and not was_published limit 1`,
  }
  const moved = {
    '역할을 다른 표로 옮기기': `update public.duty_roles set board_id = '${other}' where id = '${role}'`,
    '날짜를 다른 표로 옮기기': `update public.duty_dates set board_id = '${other}', date = '2099-01-11' where board_id = '${board}' and date = '${DATE}'`,
    '후보를 다른 표로 옮기기': `update public.duty_role_candidates set role_id = '${ids[other]}' where id = '${candidate}'`,
    '쉬는 기간을 다른 표로 옮기기': `update public.candidate_absences set candidate_id = '${ids[`${other}_candidate`]}' where candidate_id = '${candidate}'`,
    '칸을 다른 표로 옮기기': `update public.duty_assignments set role_id = '${ids[other]}', date = '2099-01-11' where role_id = '${role}' and date = '${DATE}'`,
    '두 표를 섞어 저장': callSql('save_assignments', [cell(role), cell(ids[other])]),
    '두 표를 섞어 비우기': callSql('set_assignments', [cell(role, ''), cell(ids[other], '')]),
  }
  return [
    ...Object.entries(mine).map(([name, sql]): Attempt => ({ name: `${board} ${name}`, needs: [board], sql })),
    ...Object.entries(moved).map(([name, sql]): Attempt => ({
      name: `${board} ${name}`,
      needs: ['serving', 'volunteer'],
      sql,
    })),
  ]
}

function otherAttempts(ids: Record<string, string>, target: string): Attempt[] {
  const groups: [Attempt['needs'], Record<string, string>][] = [
    [
      'everyone',
      {
        '공개된 주보 읽기': `select 1 from public.bulletins where id = '${ids.open_bulletin}'`,
        '주보 버전 읽기': `select 1 from public.bulletin_versions where id = '${ids.version}'`,
        '공개된 칸 읽기': `select 1 from public.duty_assignments where role_id = '${ids.serving}' and date = '${OPEN_DATE}'`,
        '공개된 변경 기록 읽기': `select 1 from public.assignment_changes where role_id = '${ids.serving}' and was_published limit 1`,
        '역할 읽기': `select 1 from public.duty_roles where id = '${ids.serving}'`,
        '날짜 읽기': `select 1 from public.duty_dates where board_id = 'serving' and date = '${DATE}'`,
        '후보 읽기': `select 1 from public.duty_role_candidates where id = '${ids.serving_candidate}'`,
        '사람 읽기': `select 1 from public.people where id = '${ids.person}'`,
        '팀 이름 읽기': `select 1 from public.unit_names where unit_id = '${ids.unit}'`,
      },
    ],
    [['bulletin'], { '공개 전 주보 읽기': `select 1 from public.bulletins where id = '${ids.bulletin}'` }],
    [
      ['people'],
      {
        '사람 추가': `insert into public.people (name) values ('새 사람')`,
        '사람 고치기': `update public.people set title = '시험' where id = '${ids.person}'`,
        '표에 없는 사람 지우기': `delete from public.people where id = '${ids.free_person}'`,
        '연락처 읽기': `select 1 from public.people_private where person_id = '${ids.person}'`,
        '연락처 고치기': `update public.people_private set phone = '011' where person_id = '${ids.person}'`,
        '팀 추가': `insert into public.units (kind) values ('team')`,
        '팀 고치기': `update public.units set sort = 3 where id = '${ids.unit}'`,
        '표에 없는 팀 지우기': `delete from public.units where id = '${ids.free_unit}'`,
        '팀 이름 추가': `insert into public.unit_names (unit_id, name) values ('${ids.free_unit}', '새 이름')`,
        '소속 읽기': `select 1 from public.unit_members where person_id = '${ids.person}'`,
        '소속 추가': `insert into public.unit_members (unit_id, person_id) values ('${ids.free_unit}', '${ids.person}')`,
      },
    ],
    [
      ['people', 'serving', 'volunteer'],
      {
        '두 표의 후보인 사람 지우기': `delete from public.people where id = '${ids.person}'`,
        '두 표의 칸에 있는 팀 지우기': `delete from public.units where id = '${ids.assigned_unit}'`,
      },
    ],
    [['people', 'serving'], { '섬김표 후보인 팀 지우기': `delete from public.units where id = '${ids.unit}'` }],
    [
      ['bulletin'],
      {
        '주보 추가': `insert into public.bulletins (date) values ('1999-01-03')`,
        '주보 고치기': `update public.bulletins set issue = '1' where id = '${ids.bulletin}'`,
        '초안 읽기': `select 1 from public.bulletin_drafts where bulletin_id = '${ids.bulletin}'`,
        '초안 저장': `select public.save_bulletin_draft('${ids.bulletin}', '{}', 1)`,
        발행: `select public.publish_bulletin('${ids.bulletin}')`,
        '버전 추가': `insert into public.bulletin_versions (bulletin_id, version_no, doc) values ('${ids.bulletin}', 5, '{}')`,
        'PDF 주소 고치기': `update public.bulletin_versions set pdf_path = 'x' where id = '${ids.version}'`,
        '서식 추가': `insert into public.bulletin_templates (name, doc) values ('새 서식', '{}')`,
        '서식 지우기': `delete from public.bulletin_templates where id = '${ids.template}'`,
        '교회 정보 추가': `insert into public.church_settings (key, value) values ('시험', '{}')`,
        'PDF 올리기': `insert into storage.objects (bucket_id, name) values ('bulletin-pdfs', '새 파일.pdf')`,
        '그림 올리기': `insert into storage.objects (bucket_id, name) values ('bulletin-images', '새 파일.png')`,
      },
    ],
    [
      ['accounts'],
      {
        '계정 목록': `select * from public.admin_list_members() limit 1`,
        '다른 계정 읽기': `select id from public.profiles where id = '${target}'`,
        '명단 연결': `select public.admin_set_member_person('${target}', '${ids.person}')`,
        '역할 주기': `select public.admin_set_module_role('${target}', 'serving', 'editor', true)`,
        '상태 바꾸기': `select public.admin_set_member_status('${target}', 'approved', 'rejected')`,
        '옛 함수로 권한 바꾸기': `select public.admin_change_member_role('${target}', 'reader', 'editor')`,
        '더 옛 함수로 권한 바꾸기': `select public.admin_set_member_role('${target}', 'editor')`,
        '받은 의견 읽기': `select 1 from public.feedback where id = '${ids.feedback}'`,
        '받은 의견 고치기': `update public.feedback set status = 'done' where id = '${ids.feedback}'`,
        '새 메뉴 역할 직접 주기': `insert into public.module_members (user_id, module, role) values ('${target}', 'sample', 'writer')`,
      },
    ],
    [['accounts', 'bulletin'], { '주보 지우기': `delete from public.bulletins where id = '${ids.bulletin}'` }],
    [
      ['accounts', 'serving', 'volunteer'],
      { '표 이름 고치기': `update public.duty_boards set sort = 9 where id = 'serving'` },
    ],
    [
      ['serving', 'volunteer'],
      { '지운 역할의 기록 읽기': `select 1 from public.assignment_changes where board_id = '' limit 1` },
    ],
    [
      'nobody',
      {
        ...Object.fromEntries(
          ALL.map((feature) => [
            `${feature} 역할 직접 주기`,
            `insert into public.module_members (user_id, module, role) values ('${target}', '${feature}', '${FEATURES[feature].split(':')[1]}')`,
          ]),
        ),
        '기본 기능 역할 직접 지우기': `delete from public.module_members where module in ('serving', 'volunteer', 'people', 'bulletin', 'accounts')`,
        '계정 직접 고치기': `update public.profiles set role = 'admin' where id = '${target}'`,
      },
    ],
  ]
  return groups.flatMap(([needs, group]) => Object.entries(group).map(([name, sql]) => ({ name, needs, sql })))
}

test('기능마다 그 역할을 가진 계정만 고치고, 승인 대기와 거절된 계정은 역할이 있어도 못 고친다', () => {
  const ids = addRows()
  const attempts = [
    ...boardAttempts('serving', ids),
    ...boardAttempts('volunteer', ids),
    ...otherAttempts(ids, addUser('reader')),
  ]
  const all = rolesFor(ALL)
  const cases: [string, string | null, Feature[]][] = [
    ...ALL.map((feature): [string, string, Feature[]] => [
      `${feature}만`,
      addUser('reader', rolesFor([feature])),
      [feature],
    ]),
    ['섬김표와 봉사표', addUser('reader', rolesFor(['serving', 'volunteer'])), ['serving', 'volunteer']],
    ['사람·팀과 섬김표', addUser('reader', rolesFor(['people', 'serving'])), ['people', 'serving']],
    ['옛 편집자', addUser('editor'), EDITOR],
    ['옛 관리자', addUser('admin'), ALL],
    ['교인', addUser('reader'), []],
    ['역할이 있는 승인 대기', addUser('pending', all), []],
    ['역할이 있는 거절', addUser('rejected', all), []],
    ['로그인하지 않은 사람', null, []],
  ]
  for (const [name, user, features] of cases) {
    const results = tryAndUndo(user, attempts)
    const done = attempts.filter((attempt) => isDone(results[attempt.name])).map((attempt) => attempt.name)
    const allowed = attempts
      .filter(
        ({ needs }) => needs === 'everyone' || (needs !== 'nobody' && needs.every((need) => features.includes(need))),
      )
      .map((attempt) => attempt.name)
    expect(done, `${name} 계정이 한 일`).toEqual(allowed)
  }
})

test('도우미 사용량은 그 기능의 편집자만 남긴다', () => {
  const [bulletin, serving] = [addUser('reader', ['bulletin:editor']), addUser('reader', ['serving:editor'])]
  const call = (user: string, board: string) =>
    `insert into public.rule_assist_calls (user_id, board_id, model) values ('${user}', '${board}', 'test')`
  const style = (user: string) => `insert into public.bulletin_style_calls (user_id, model) values ('${user}', 'test')`
  const attempts = [
    { name: '섬김표 도우미 기록', sql: call(serving, 'serving') },
    { name: '봉사표 도우미 기록', sql: call(serving, 'volunteer') },
    { name: '주보 도우미 기록', sql: style(bulletin) },
  ]
  expect(tryAndUndo(serving, attempts)).toEqual({
    '섬김표 도우미 기록': '1',
    '봉사표 도우미 기록': '42501',
    '주보 도우미 기록': '42501',
  })
  expect(tryAndUndo(bulletin, attempts)).toEqual({
    '섬김표 도우미 기록': '42501',
    '봉사표 도우미 기록': '42501',
    '주보 도우미 기록': '1',
  })
})

test('profiles.role만 바꾸는 이전 방식도 기능별 역할로 저장된다', () => {
  const user = addUser('pending')
  expect(rolesOf(user)).toEqual([])
  for (const [role, features] of [
    ['editor', EDITOR],
    ['admin', ALL],
    ['rejected', []],
    ['admin', ALL],
    ['editor', EDITOR],
    ['pending', []],
    ['reader', []],
  ] as [Role, Feature[]][]) {
    setRole(user, role)
    expect(rolesOf(user), role).toEqual(rolesFor(features))
  }
  giveRoles(user, ['sample:writer', 'serving:editor'])
  setRole(user, 'editor')
  expect(rolesOf(user), '이미 일부 기능의 편집자면 넓히지 않는다').toEqual(['sample:writer', 'serving:editor'])
  setRole(user, 'reader')
  expect(rolesOf(user), '새 메뉴의 역할은 건드리지 않는다').toEqual(['sample:writer'])
})

test('이전 방식으로 바꿨다가 되돌리면 일부만 받은 기능이 그대로 돌아온다', () => {
  for (const [features, mine, others] of [
    [['serving'], 'editor', ['admin', 'reader', 'rejected']],
    [['people', 'bulletin'], 'editor', ['admin', 'reader', 'rejected']],
    [['accounts'], 'admin', ['editor', 'reader', 'rejected']],
    [['accounts', 'volunteer'], 'admin', ['editor', 'reader', 'rejected']],
  ] as [Feature[], Role, Role[]][]) {
    for (const other of others) {
      const user = addUser(mine)
      runSql(`delete from public.module_members where user_id = :'user';`, { user })
      giveRoles(user, rolesFor(features))
      setRole(user, other)
      expect(rolesOf(user), `${features} → ${other}`).toEqual(
        rolesFor(other === 'admin' ? ALL : other === 'editor' ? EDITOR : []),
      )
      setRole(user, mine)
      expect(rolesOf(user), `${features} → ${other} → ${mine}`).toEqual(rolesFor(features))
    }
  }
})

test('이전 앱에서 승인을 취소하거나 거절한 계정은 다시 승인해도 기본 기능의 역할이 없다', async ({ page }) => {
  const { token } = await addAdmin(page)
  for (const from of ['pending', 'rejected'] as const) {
    for (const to of ['admin', 'editor', 'reader'] as const) {
      for (const added of [null, 'sample:writer', 'people:editor']) {
        const user = addUser(from)
        setRole(user, to)
        if (added) expect(await setModuleRole(token, user, added, true)).toBe('ok')
        setRole(user, from)
        expect((await setStatus(token, user, from, 'approved')).code).toBe('ok')
        expect([summaryOf(user), rolesOf(user)], `${from} → ${to}, ${added} → ${from} → 승인`).toEqual([
          'reader',
          added === 'sample:writer' ? [added] : [],
        ])
      }
    }
  }
})

test('새 함수로 거절했다가 승인하면 역할이 모두 돌아오고, 새 메뉴의 역할은 어느 방식으로도 남는다', async ({
  page,
}) => {
  const { token } = await addAdmin(page)
  const oldApprovals = [(user: string) => setRole(user, 'editor'), (user: string) => setRole(user, 'admin')]
  for (const features of [['serving'], ['people', 'bulletin'], ['accounts'], EDITOR, ALL] as Feature[][]) {
    for (const prepare of [() => {}, ...oldApprovals]) {
      const user = addUser('rejected')
      prepare(user)
      if (summaryOf(user) === 'rejected') await setStatus(token, user, 'rejected', 'approved')
      for (const feature of ALL) {
        expect(await setModuleRole(token, user, FEATURES[feature], features.includes(feature))).toBe('ok')
      }
      expect(await setModuleRole(token, user, 'sample:writer', true)).toBe('ok')
      const given = [...rolesFor(features), 'sample:writer'].sort()
      for (const round of [1, 2]) {
        expect((await setStatus(token, user, 'approved', 'rejected')).code).toBe('ok')
        expect((await setStatus(token, user, 'rejected', 'approved')).code).toBe('ok')
        expect(rolesOf(user), `${features} ${round}번째`).toEqual(given)
      }
    }
  }
  const user = addUser('admin', ['sample:writer'])
  for (const role of ['rejected', 'reader', 'rejected', 'reader'] as const) setRole(user, role)
  expect(rolesOf(user), '이전 앱에서 거절과 승인을 되풀이한 계정').toEqual(['sample:writer'])
})

test('일부 기능만 고치는 사람은 계정에 연결된 교인을 지우지 못하고, 모든 기능의 편집자는 전처럼 지운다', () => {
  const remove = (person: string) => [{ name: '지우기', sql: `delete from public.people where id = '${person}'` }]
  const linked = addUser('reader')
  const person = runSql(`insert into public.people (name) values ('연결시험') returning id;`)
  runSql(`update public.profiles set person_id = :'person' where id = :'linked';`, { person, linked })
  const people = addUser('reader', ['people:editor'])
  const accountsToo = addUser('reader', ['people:editor', 'accounts:admin'])
  const editor = addUser('editor')
  for (const status of ['reader', 'rejected'] as const) {
    setRole(linked, status)
    expect(tryAndUndo(people, remove(person)), status).toEqual({ 지우기: '42501' })
    for (const user of [accountsToo, editor]) expect(tryAndUndo(user, remove(person)), status).toEqual({ 지우기: '1' })
  }
})

async function addAdmin(page: Page) {
  const email = newEmail('feature-admin')
  await page.context().clearCookies()
  await logIn(page, email)
  const id = runSql(`select id from auth.users where email = :'email';`, { email })
  setRole(id, 'admin')
  return { id, token: await readAccessToken(page) }
}

async function call(token: string, name: string, values: object) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(values),
  })
  const body = (await response.json()) as string | { code: string }
  return typeof body === 'string' ? { code: 'ok', savedAt: body } : { code: body.code }
}

async function setModuleRole(token: string, id: string, given: string, on: boolean | null, savedAt?: string) {
  const [module, role] = given.split(':')
  const values = { p_user_id: id, p_module: module, p_role: role, p_on: on, ...(savedAt && { p_saved_at: savedAt }) }
  return (await call(token, 'admin_set_module_role', values)).code
}

function savedAtOf(id: string) {
  return runSql(`select updated_at from public.profiles where id = :'id';`, { id })
}

function setStatus(token: string, id: string, from: string, to: string, savedAt?: string) {
  return call(token, 'admin_set_member_status', {
    p_user_id: id,
    p_from: from,
    p_to: to,
    ...(savedAt && { p_saved_at: savedAt }),
  })
}

test('관리자가 역할을 하나씩 주고 빼면 요약값이 맞고, 거절했다가 승인하면 역할이 돌아온다', async ({ page }) => {
  const { id: self, token } = await addAdmin(page)
  const user = addUser('pending')
  expect(await setModuleRole(token, user, 'serving:editor', true), '승인 대기에게는 주지 못한다').toBe('22023')
  expect((await setStatus(token, user, 'pending', 'approved')).code).toBe('ok')
  expect(summaryOf(user)).toBe('reader')

  for (const [given, on, summary] of [
    ['serving:editor', true, 'editor'],
    ['accounts:admin', true, 'admin'],
    ['serving:editor', false, 'admin'],
    ['accounts:admin', false, 'reader'],
    ['volunteer:editor', true, 'editor'],
    ['volunteer:editor', true, 'editor'],
  ] as const) {
    expect(await setModuleRole(token, user, given, on)).toBe('ok')
    expect(summaryOf(user), `${given} ${on}`).toBe(summary)
  }
  expect(rolesOf(user)).toEqual(['volunteer:editor'])

  const rejected = await setStatus(token, user, 'approved', 'rejected')
  expect(summaryOf(user)).toBe('rejected')
  expect(await setModuleRole(token, user, 'people:editor', true)).toBe('22023')
  expect((await setStatus(token, user, 'pending', 'approved')).code, '화면에서 본 상태와 다르다').toBe('PT409')
  expect((await setStatus(token, user, 'rejected', 'approved', rejected.savedAt)).code).toBe('ok')
  expect([summaryOf(user), rolesOf(user)]).toEqual(['editor', ['volunteer:editor']])
  expect((await setStatus(token, user, 'approved', 'rejected', rejected.savedAt)).code, '그사이 바뀌었다').toBe('PT409')
  expect((await setStatus(token, user, 'approved', 'admin')).code).toBe('22023')

  for (const on of [false, null]) expect(await setModuleRole(token, self, 'accounts:admin', on)).toBe('22023')
  for (const to of ['rejected', 'pending']) {
    expect((await setStatus(token, self, 'approved', to)).code).toBe('22023')
  }
  expect([summaryOf(self), rolesOf(self)]).toEqual(['admin', rolesFor(ALL)])
})

test('새 메뉴의 역할은 DB에 코드를 더하지 않아도 주고 뺀다', async ({ page }) => {
  const { token } = await addAdmin(page)
  const user = addUser('reader')
  const note = [
    {
      name: '메모',
      sql: `insert into public.sample_notes (title, created_by) values ('시험', '${user}')`,
    },
  ]
  expect(tryAndUndo(user, note)).toEqual({ 메모: '42501' })
  expect(await setModuleRole(token, user, 'sample:writer', true)).toBe('ok')
  expect(tryAndUndo(user, note)).toEqual({ 메모: '1' })
  expect(summaryOf(user), '편집자로 보이지 않는다').toBe('reader')
  expect(await setModuleRole(token, user, 'later:owner', true), 'DB가 모르는 메뉴').toBe('ok')
  expect(rolesOf(user)).toEqual(['later:owner', 'sample:writer'])
  expect(await setModuleRole(token, user, 'sample:writer', false)).toBe('ok')
  expect(tryAndUndo(user, note)).toEqual({ 메모: '42501' })
})

test('화면을 읽은 뒤 바뀐 계정의 역할은 늦게 저장해도 바뀌지 않는다', async ({ page }) => {
  const { token } = await addAdmin(page)
  const user = addUser('reader')
  for (const change of [
    () => setModuleRole(token, user, 'serving:editor', true),
    () => setStatus(token, user, 'approved', 'rejected'),
    () => setStatus(token, user, 'rejected', 'approved'),
    () =>
      runSql(`update public.profiles set display_name = '새 이름', updated_at = now() where id = :'user';`, { user }),
  ]) {
    const seen = savedAtOf(user)
    await change()
    const before = [savedAtOf(user), summaryOf(user), rolesOf(user)]
    expect(before[0]).not.toBe(seen)
    for (const [given, on] of [
      ['volunteer:editor', true],
      ['serving:editor', false],
    ] as const) {
      expect(await setModuleRole(token, user, given, on, seen), `${change} 뒤 ${given} ${on}`).toBe('PT409')
    }
    expect([savedAtOf(user), summaryOf(user), rolesOf(user)], `${change}`).toEqual(before)
  }
  expect(await setModuleRole(token, user, 'volunteer:editor', true, savedAtOf(user))).toBe('ok')
  expect(await setModuleRole(token, user, 'serving:editor', false, savedAtOf(user))).toBe('ok')
  expect(rolesOf(user)).toEqual(['volunteer:editor'])
})

test('두 관리자가 같은 화면을 보고 동시에 역할을 바꾸면 한 명만 저장된다', async ({ page }) => {
  const [one, two] = [await addAdmin(page), await addAdmin(page)]
  const user = addUser('reader')
  const seen = savedAtOf(user)
  const release = await holdSql(`select id from public.profiles where id = :'user' for update;`, { user })
  const saving = Promise.all([
    setModuleRole(one.token, user, 'serving:editor', true, seen),
    setModuleRole(two.token, user, 'volunteer:editor', true, seen),
  ])
  await expect.poll(waitingForLock).toBe(2)
  await release()
  expect((await saving).sort()).toEqual(['PT409', 'ok'])
  expect(rolesOf(user)).toHaveLength(1)
})

const takeRole = (token: string, id: string) => setModuleRole(token, id, 'accounts:admin', false)
const reject = async (token: string, id: string) => (await setStatus(token, id, 'approved', 'rejected')).code
const oldDemote = async (token: string, id: string) =>
  (await call(token, 'admin_change_member_role', { p_user_id: id, p_from: 'admin', p_to: 'editor' })).code

for (const [name, first, second] of [
  ['서로의 역할을 동시에 빼도', takeRole, takeRole],
  ['동시에 한 명은 역할을 빼고 한 명은 거절해도', takeRole, reject],
  ['동시에 한 명은 거절하고 한 명은 이전 앱에서 내려도', reject, oldDemote],
] as const) {
  test(`두 관리자가 ${name} 한 명은 관리자로 남는다`, async ({ page }) => {
    const [one, two] = [await addAdmin(page), await addAdmin(page)]
    const release = await holdSql(
      `select count(*) from (select from public.profiles where id in (:'one', :'two') for update) held;`,
      { one: one.id, two: two.id },
    )
    const saving = Promise.all([first(one.token, two.id), second(two.token, one.id)])
    await expect.poll(waitingForLock).toBe(2)
    await release()
    expect((await saving).sort()).toEqual(['42501', 'ok'])
    expect([one, two].filter(({ id }) => summaryOf(id) === 'admin')).toHaveLength(1)
  })
}
