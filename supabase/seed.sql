do $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_sunday date := v_today - extract(dow from v_today)::int;
  v_bulletin uuid := gen_random_uuid();
  v_version uuid := gen_random_uuid();
begin
  if exists (select 1 from public.people) or exists (select 1 from public.prayer_members) then
    return;
  end if;
  perform set_config('app.change_source', 'import', true);
  perform set_config('app.change_set', gen_random_uuid()::text, true);
  perform set_config('app.change_reason', '예시 자료', true);

  create temporary table seed_people on commit drop as
    select n, gen_random_uuid() as id, '교인 ' || n as name from generate_series(1, 30) n;
  insert into public.people (id, name, title)
    select id, name, case when n <= 3 then '목사' when n <= 8 then '장로' when n <= 16 then '집사' end from seed_people;

  create temporary table seed_units on commit drop as
    select n, gen_random_uuid() as id, '예시 ' || n || '팀' as name from generate_series(1, 5) n;
  insert into public.units (id, kind, sort) select id, 'team', n from seed_units;
  insert into public.unit_names (unit_id, name) select id, name from seed_units;
  insert into public.unit_members (unit_id, person_id, is_leader)
    select u.id, p.id, p.n <= 5 from seed_people p join seed_units u on u.n = (p.n - 1) % 5 + 1;

  create temporary table seed_roles on commit drop as
    select gen_random_uuid() as id, r.* from (values
      ('serving', '사회', '낮예배', 0, 1, 10),
      ('serving', '기도', '낮예배', 0, 1, 20),
      ('serving', '찬양', '낮예배', 0, 0, 30),
      ('serving', '반주자', '낮예배', 0, 0, 40),
      ('serving', 'ppt', '낮예배', 0, 0, 50),
      ('serving', '사회', '오후예배', 0, 1, 60),
      ('serving', '찬양', '오후예배', 0, 0, 70),
      ('serving', '기도인도', '금요심야', -2, 1, 80),
      ('serving', '초등부', '교회학교 설교', 0, 0, 90),
      ('volunteer', '주일예배 안내', '주일', 0, 0, 10),
      ('volunteer', '특송', '주일', 0, 1, 20),
      ('volunteer', '주일 예배 후 청소', '주일', 0, 0, 30),
      ('volunteer', '토요일 대청소', '토요일', 6, 0, 40)
    ) as r (board_id, name, group_name, day_offset, bulletin_week_offset, sort);
  insert into public.duty_roles (id, board_id, name, group_name, day_offset, bulletin_week_offset, sort) select * from seed_roles;

  insert into public.duty_role_candidates (role_id, person_id, position)
    select r.id, p.id, p.n from seed_roles r join seed_people p on (p.n + r.sort / 10) % 5 = 0 where r.board_id = 'serving';
  insert into public.duty_role_candidates (role_id, unit_id, position)
    select r.id, u.id, u.n from seed_roles r cross join seed_units u where r.board_id = 'volunteer';

  create temporary table seed_dates on commit drop as
    select w, v_sunday + w * 7 as date from generate_series(-4, 12) w;
  insert into public.duty_dates (board_id, date, status, published_at)
    select b, date, case when w <= 8 then 'published' else 'draft' end, case when w <= 8 then now() end
    from seed_dates cross join unnest(array['serving', 'volunteer']) b;

  insert into public.duty_assignments (role_id, date, value, person_ids)
    select r.id, d.date, p.name, array[p.id]
    from seed_roles r cross join seed_dates d
    join seed_people p on p.n = (((d.w + 4) % 6) * 5 + (100 - r.sort / 10) % 5 + 4) % 30 + 1
    where r.board_id = 'serving' and d.w <= 8;
  insert into public.duty_assignments (role_id, date, value, unit_id)
    select r.id, d.date, u.name, u.id
    from seed_roles r cross join seed_dates d join seed_units u on u.n = (d.w + 4 + r.sort / 10) % 5 + 1
    where r.board_id = 'volunteer' and d.w <= 8;

  insert into public.rule_documents (board_id, version, body) values
    ('serving', 1, '같은 사람은 한 주에 한 역할만 맡는다. 후보를 순서대로 돌아가며 배정한다.'),
    ('volunteer', 1, '예시 1팀부터 5팀까지 한 주씩 돌아가며 맡는다.');

  insert into public.bulletins (id, date, issue, status) values (
    v_bulletin, v_sunday, to_char(v_sunday, 'YYYY-') || lpad(((extract(doy from v_sunday)::int - 1) / 7 + 1)::text, 2, '0'), 'published'
  );
  insert into public.bulletin_versions (id, bulletin_id, version_no, doc) values (v_version, v_bulletin, 1, jsonb_build_object(
    'version', 1,
    'scale', '{"notice": 1, "cover": 1, "day": 1, "pm": 1}'::jsonb,
    'panels', jsonb_build_object(
      'notice', '[{"id": "news", "type": "news", "title": "교회소식", "items": [{"id": "news1", "text": "개발용 예시 주보입니다."}]}]'::jsonb,
      'cover', jsonb_build_array(jsonb_build_object(
        'id', 'cover', 'type', 'cover', 'layout', 'full', 'denomination', '예시 교단', 'churchName', '예시 교회',
        'dateLabel', to_char(v_sunday, 'FMMM"월 "FMDD"일"'), 'issueLabel', '', 'motto', '', 'footer', ''
      )),
      'day', '[{"id": "dayhead", "type": "header", "title": "예배안내", "time": "오전 11시 30분", "lines": "사회 교인 4 · 설교 교인 1"}, {"id": "dayorder", "type": "order", "rows": [{"id": "day1", "stand": false, "name": "예배시작", "content": "", "by": "사회자"}, {"id": "day2", "stand": true, "name": "찬송", "content": "예시 찬송", "by": "다같이"}, {"id": "day3", "stand": false, "name": "설교", "content": "예시 설교 제목", "by": "교인 1"}, {"id": "day4", "stand": true, "name": "축도", "content": "", "by": "교인 1"}]}]'::jsonb,
      'pm', '[{"id": "pmhead", "type": "header", "title": "오후예배", "time": "오후 4시", "lines": "사회 교인 5"}]'::jsonb
    )
  ));
  update public.bulletins set current_version_id = v_version where id = v_bulletin;
  insert into public.bulletin_drafts (bulletin_id, doc) select bulletin_id, doc from public.bulletin_versions where id = v_version;

  insert into public.prayer_teams (name, display_order) values ('예시 1팀', 1), ('예시 2팀', 2);
  insert into public.prayer_members (name, team_id)
    select '청년 ' || n, (select id from public.prayer_teams where display_order = n % 2 + 1) from generate_series(1, 6) n;
  insert into public.prayer_requests (member_id, content, week_start, series_id)
    select id, name || '의 예시 기도제목', v_sunday - 7, gen_random_uuid() from public.prayer_members;
end;
$$;
