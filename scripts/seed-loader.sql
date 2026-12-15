begin;
select set_config('app.change_source', 'import', true),
  set_config('app.change_set', gen_random_uuid()::text, true),
  set_config('app.change_reason', '기존 엑셀·구글 시트에서 가져오기', true);

create temporary view seed_rows as
  select s.k, t.v, (t.o - 1)::int as i
  from public._seed s, jsonb_array_elements(s.j) with ordinality as t (v, o);

create or replace function pg_temp.sid(kind text, n int) returns uuid language sql immutable as
  $$ select md5('durein-seed:' || kind || ':' || n)::uuid $$;

create or replace function pg_temp.day(n int) returns date language sql immutable as
  $$ select date '2020-01-01' + n $$;

insert into public.people (id, name)
  select pg_temp.sid('p', i), v #>> '{}' from seed_rows where k = 'P';

insert into public.units (id, kind, sort)
  select pg_temp.sid('u', i), v ->> 1, 0 from seed_rows where k = 'U';
insert into public.unit_names (unit_id, name)
  select pg_temp.sid('u', i), v ->> 0 from seed_rows where k = 'U';

insert into public.unit_members (unit_id, person_id, valid_from, valid_to)
  select pg_temp.sid('u', (v ->> 0)::int), pg_temp.sid('p', (v ->> 1)::int), (v ->> 2)::date, (v ->> 3)::date
  from seed_rows where k = 'M';

insert into public.duty_roles (id, board_id, name, group_name, day_offset, bulletin_week_offset, scheduled, sort)
  select pg_temp.sid('r', i), v ->> 0, v ->> 1, v ->> 2, (v ->> 3)::int, (v ->> 4)::int, (v ->> 5) = '1', (v ->> 6)::int
  from seed_rows where k = 'R';

insert into public.duty_role_candidates (role_id, person_id, unit_id, label, position, valid_from, valid_to)
  select pg_temp.sid('r', (v ->> 0)::int),
    case when v ->> 1 = 'p' then pg_temp.sid('p', (v ->> 2)::int) end,
    case when v ->> 1 = 'u' then pg_temp.sid('u', (v ->> 2)::int) end,
    case when v ->> 1 = 'l' then v ->> 2 end,
    (v ->> 3)::int, (v ->> 4)::date, (v ->> 5)::date
  from seed_rows where k = 'C';

insert into public.duty_dates (board_id, date, label)
  select v ->> 0, (v ->> 1)::date, v ->> 2 from seed_rows where k = 'D';

insert into public.duty_assignments (role_id, date, value, person_ids, unit_id, original_unit_id, actual_date)
  select pg_temp.sid('r', (v ->> 0)::int),
    pg_temp.day((v ->> 1)::int),
    case when jsonb_typeof(v -> 2) = 'array'
      then (select string_agg(p.name, '/' order by x.o) from jsonb_array_elements_text(v -> 2) with ordinality as x (n, o)
        join public.people p on p.id = pg_temp.sid('p', x.n::int))
      else v ->> 2 end,
    coalesce(array(
      select pg_temp.sid('p', x::int)
      from jsonb_array_elements_text(case when jsonb_typeof(v -> 2) = 'array' then v -> 2 when jsonb_typeof(v -> 3) = 'array' then v -> 3 else '[]' end) as x
    ), '{}'),
    case when coalesce((v ->> 4)::int, -1) >= 0 then pg_temp.sid('u', (v ->> 4)::int) end,
    case when coalesce((v ->> 5)::int, -1) >= 0 then pg_temp.sid('u', (v ->> 5)::int) end,
    case when coalesce((v ->> 6)::int, -1) >= 0 then pg_temp.day((v ->> 6)::int) end
  from seed_rows where k like 'X%';

update public.duty_dates set status = 'published', published_at = now();

drop view seed_rows;
drop table public._seed;
commit;
