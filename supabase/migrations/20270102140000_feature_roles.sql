-- 권한을 profiles.role 하나에서 module_members의 기능별 역할로 옮긴다.
-- 옮기기 전과 후에 계정마다 할 수 있는 일을 재서 하나라도 다르면 전체를 되돌린다.
do $$
begin
  lock table public.profiles, public.module_members in share row exclusive mode;
  if (select array_agg(id order by id) from public.duty_boards) is distinct from array['serving', 'volunteer'] then
    raise exception '표가 섬김표와 봉사표 둘이 아니라 권한을 옮기지 않았어요';
  end if;
end;
$$;

create temporary table abilities_before (user_id uuid primary key, editor boolean, admin boolean, roles text[]) on commit drop;

do $$
declare
  v_user uuid;
begin
  for v_user in select id from public.profiles loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
    insert into abilities_before values (
      v_user,
      public.is_editor(),
      public.is_admin(),
      array(
        select module || ':' || role from public.module_members
        where user_id = v_user and module <> all (array['serving', 'volunteer', 'people', 'bulletin', 'accounts'])
          and public.has_module_role(module, role)
      )
    );
  end loop;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

insert into public.module_members (module, user_id, role)
select feature, id, 'editor'
from public.profiles cross join unnest(array['serving', 'volunteer', 'people', 'bulletin']) as feature
where role in ('editor', 'admin')
on conflict do nothing;

insert into public.module_members (module, user_id, role)
select 'accounts', id, 'admin' from public.profiles where role = 'admin'
on conflict do nothing;

comment on table public.module_members is '[공용] 기능별 역할. 권한은 이 표로 확인한다. 역할 이름은 각 메뉴의 module.ts가 정한다';
comment on column public.profiles.role is '계정 상태. pending과 rejected는 역할이 있어도 쓰지 못한다. reader, editor, admin은 module_members의 요약이고 권한 확인에는 쓰지 않는다';
comment on table public.people_private is '[공용] 교인 연락처와 메모. 사람·팀 편집자만 읽는다';

create or replace function public.has_module_role(p_module text, variadic p_roles text[] default '{}'::text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.module_members m
    join public.profiles p on p.id = m.user_id
    where m.user_id = (select auth.uid())
      and p.role not in ('pending', 'rejected')
      and m.module = p_module
      and (cardinality(p_roles) = 0 or m.role = any (p_roles))
  )
$$;

-- 공개된 주보의 읽기 규칙이 로그인하지 않은 사람에게도 이 함수를 부른다.
grant execute on function public.has_module_role(text, text[]) to anon;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_module_role('accounts', 'admin')
$$;

create or replace function public.has_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.module_members m
    join public.profiles p on p.id = m.user_id
    where m.module = 'accounts' and m.role = 'admin' and p.role not in ('pending', 'rejected')
  )
$$;

drop function public.claim_first_admin();

-- 공개 전 칸의 읽기 규칙이 로그인하지 않은 사람에게도 이 함수를 부른다.
create function public.editable_boards()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(
    select board from unnest(array['serving', 'volunteer']) as board
    where public.has_module_role(board, 'editor')
  )
$$;
revoke execute on function public.editable_boards() from public;
grant execute on function public.editable_boards() to anon, authenticated, service_role;

-- 빈 값으로 지우는 칸은 RLS에서 오류 없이 0행으로 끝나므로 먼저 확인한다.
create function public.can_edit_items(p_items jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.role()) is not distinct from 'service_role'
    or (
      cardinality(public.editable_boards()) > 0
      and not exists (
        select 1 from jsonb_array_elements(p_items) as item
        join public.duty_roles r on r.id = (item ->> 'role_id')::uuid
        where r.board_id <> all ((select public.editable_boards())::text[])
      )
    )
$$;
revoke execute on function public.can_edit_items(jsonb) from public, anon;
grant execute on function public.can_edit_items(jsonb) to authenticated, service_role;

create function public.feature_roles(p_user_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array(
    select module || ':' || role from public.module_members
    where user_id = p_user_id
      and module || ':' || role in ('serving:editor', 'volunteer:editor', 'people:editor', 'bulletin:editor', 'accounts:admin')
    order by 1
  )
$$;
revoke execute on function public.feature_roles(uuid) from public, anon, authenticated;

create function public.legacy_role(p_roles text[])
returns public.app_role
language sql
stable
set search_path = ''
as $$
  select case
    when 'accounts:admin' = any (p_roles) then 'admin'
    when cardinality(p_roles) > 0 then 'editor'
    else 'reader'
  end::public.app_role
$$;
revoke execute on function public.legacy_role(text[]) from public, anon, authenticated;

alter table public.profiles
  add column replaced_roles text[] not null default '{}',
  add column replaced_status public.app_role;
comment on column public.profiles.replaced_roles is 'role이 마지막으로 바뀌기 전의 기능별 역할. 이전 앱에서 되돌리면 그대로 복원한다';
comment on column public.profiles.replaced_status is 'role이 마지막으로 바뀌기 전의 값. 새 함수로 바꾸면 비운다';

-- profiles.role만 바꾸는 이전 앱과 SQL도 같은 뜻의 기능별 역할로 저장되게 한다.
-- 승인 대기로 돌아가면 역할을 비우고, 거절하면 다시 승인할 때 돌아오도록 남긴다.
-- 거절됐던 계정을 이전 앱에서 승인했다가 다시 거절하면 승인 취소인지 새 거절인지 알 수 없어, 승인 전과 후에 모두 있던 역할만 남긴다.
create function public.sync_module_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text[] := public.feature_roles(new.id);
  v_new text[];
begin
  v_new := case
    when new.role = 'pending' then '{}'
    when new.role = 'rejected' and old.role not in ('pending', 'rejected') and new.replaced_status = 'rejected'
      then array(select unnest(v_old) intersect select unnest(new.replaced_roles))
    when new.role in ('rejected', public.legacy_role(v_old)) then v_old
    when new.role = public.legacy_role(new.replaced_roles) then new.replaced_roles
    when new.role = 'admin' then array['serving:editor', 'volunteer:editor', 'people:editor', 'bulletin:editor', 'accounts:admin']
    when new.role = 'editor' then array['serving:editor', 'volunteer:editor', 'people:editor', 'bulletin:editor']
    else '{}'
  end;
  delete from public.module_members
  where user_id = new.id and module || ':' || role = any (v_old) and module || ':' || role <> all (v_new);
  insert into public.module_members (module, user_id, role)
  select split_part(given, ':', 1), new.id, split_part(given, ':', 2) from unnest(v_new) as given
  on conflict do nothing;
  if new.role <> old.role then
    new.replaced_roles := v_old;
    new.replaced_status := old.role;
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_module_roles() from public, anon, authenticated, service_role;

create trigger profiles_sync_module_roles
  before update of role on public.profiles
  for each row
  execute function public.sync_module_roles();

create function public.admin_set_module_role(p_user_id uuid, p_module text, p_role text, p_on boolean)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.app_role;
  v_saved_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('public.admin_change_member_role', 0));
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) and p_module = 'accounts' and p_role = 'admin' and p_on is not true then
    raise exception '자기 자신의 관리자 권한은 내릴 수 없어요' using errcode = '22023';
  end if;
  select role into v_status from public.profiles where id = p_user_id for update;
  if not found then
    raise exception '없는 계정이에요' using errcode = '22023';
  end if;
  if p_on then
    if v_status in ('pending', 'rejected') then
      raise exception '승인된 계정에만 역할을 줄 수 있어요' using errcode = '22023';
    end if;
    insert into public.module_members (module, user_id, role) values (p_module, p_user_id, p_role)
    on conflict do nothing;
  else
    delete from public.module_members where user_id = p_user_id and module = p_module and role = p_role;
  end if;
  update public.profiles
  set role = case when v_status in ('pending', 'rejected') then v_status else public.legacy_role(public.feature_roles(p_user_id)) end,
    replaced_status = null,
    updated_at = now()
  where id = p_user_id
  returning updated_at into v_saved_at;
  return v_saved_at;
end;
$$;
revoke execute on function public.admin_set_module_role(uuid, text, text, boolean) from public, anon;
grant execute on function public.admin_set_module_role(uuid, text, text, boolean) to authenticated, service_role;

create function public.admin_set_member_status(
  p_user_id uuid,
  p_from text,
  p_to text,
  p_saved_at timestamptz default null
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_saved_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('public.admin_change_member_role', 0));
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (p_to in ('pending', 'approved', 'rejected')) is not true then
    raise exception '없는 상태예요' using errcode = '22023';
  end if;
  if p_user_id = (select auth.uid()) and p_to <> 'approved' then
    raise exception '자기 자신은 거절할 수 없어요' using errcode = '22023';
  end if;
  update public.profiles
  set role = case p_to when 'approved' then public.legacy_role(public.feature_roles(id)) else p_to::public.app_role end,
    replaced_status = null,
    updated_at = now()
  where id = p_user_id
    and case when role in ('pending', 'rejected') then role::text else 'approved' end = p_from
    and (p_saved_at is null or updated_at = p_saved_at)
  returning updated_at into v_saved_at;
  if not found then
    raise exception 'member status changed' using errcode = 'PT409';
  end if;
  return v_saved_at;
end;
$$;
revoke execute on function public.admin_set_member_status(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.admin_set_member_status(uuid, text, text, timestamptz) to authenticated, service_role;

-- 사람이나 팀을 지우면 표의 담당자 후보도 함께 지워지므로, 고칠 수 없는 표에 들어 있으면 막는다.
create function public.keep_other_boards()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_boards text[] := public.editable_boards();
begin
  if (select auth.uid()) is not null and (
    exists (
      select 1 from public.duty_role_candidates c join public.duty_roles r on r.id = c.role_id
      where (c.person_id = old.id or c.unit_id = old.id) and r.board_id <> all (v_boards)
    )
    or exists (
      select 1 from public.duty_assignments a join public.duty_roles r on r.id = a.role_id
      where (a.unit_id = old.id or a.original_unit_id = old.id) and r.board_id <> all (v_boards)
    )
  ) then
    raise exception '고칠 수 없는 표의 담당자예요' using errcode = '42501';
  end if;
  return old;
end;
$$;
revoke execute on function public.keep_other_boards() from public, anon, authenticated, service_role;

create trigger people_keep_other_boards
  before delete on public.people
  for each row
  execute function public.keep_other_boards();
create trigger units_keep_other_boards
  before delete on public.units
  for each row
  execute function public.keep_other_boards();

-- 교인을 지우면 계정과의 연결도 풀린다. 네 기능을 모두 고치는 지금의 편집자는 전처럼 지울 수 있고, 일부 기능만 고치는 사람은 막는다.
create function public.keep_linked_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
    and not public.is_admin()
    and not (
      public.editable_boards() @> array['serving', 'volunteer']
      and public.has_module_role('people', 'editor')
      and public.has_module_role('bulletin', 'editor')
    )
    and exists (select 1 from public.profiles where person_id = old.id or rejected_person_id = old.id)
  then
    raise exception '계정에 연결된 교인이에요' using errcode = '42501';
  end if;
  return old;
end;
$$;
revoke execute on function public.keep_linked_person() from public, anon, authenticated, service_role;

create trigger people_keep_linked_person
  before delete on public.people
  for each row
  execute function public.keep_linked_person();

create or replace function public.set_assignments(
  p_items jsonb,
  p_source text default 'manual',
  p_reason text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_set uuid := gen_random_uuid();
  v_item jsonb;
  v_value text;
  v_role uuid;
  v_date date;
begin
  if not public.can_edit_items(p_items) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_source not in ('manual', 'swap', 'revert', 'import', 'rule', 'ai') then
    raise exception 'invalid source' using errcode = '22023';
  end if;
  perform set_config('app.change_set', v_set::text, true);
  perform set_config('app.change_source', p_source, true);
  perform set_config('app.change_reason', coalesce(p_reason, ''), true);
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_role := (v_item ->> 'role_id')::uuid;
    v_date := (v_item ->> 'date')::date;
    v_value := btrim(coalesce(v_item ->> 'value', ''));
    insert into public.duty_dates (board_id, date)
      select board_id, v_date from public.duty_roles where id = v_role
      on conflict do nothing;
    if v_value = '' then
      delete from public.duty_assignments where role_id = v_role and date = v_date;
    else
      insert into public.duty_assignments as a (
        role_id, date, value, person_ids, unit_id, original_unit_id, out_of_pool, updated_at, updated_by
      ) values (
        v_role,
        v_date,
        v_value,
        coalesce(array(select jsonb_array_elements_text(v_item -> 'person_ids'))::uuid[], '{}'),
        nullif(v_item ->> 'unit_id', '')::uuid,
        nullif(v_item ->> 'original_unit_id', '')::uuid,
        coalesce((v_item ->> 'out_of_pool')::boolean, false),
        now(),
        (select auth.uid())
      )
      on conflict (role_id, date) do update set
        value = excluded.value,
        person_ids = excluded.person_ids,
        unit_id = excluded.unit_id,
        original_unit_id = coalesce(excluded.original_unit_id, a.original_unit_id),
        out_of_pool = excluded.out_of_pool,
        updated_at = now(),
        updated_by = excluded.updated_by;
    end if;
  end loop;
  return v_set;
end;
$$;

create or replace function public.save_assignments(
  p_items jsonb,
  p_source text default 'manual',
  p_undo uuid default null,
  p_expected jsonb default null
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_set uuid;
begin
  if not public.can_edit_items(p_items) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  lock table public.duty_assignments in share row exclusive mode;

  select jsonb_agg(
      coalesce(to_jsonb(a), jsonb_build_object('role_id', i ->> 'role_id', 'date', i ->> 'date', 'value', ''))
      order by n
    ) into v_before
    from jsonb_array_elements(p_items) with ordinality as items (i, n)
    left join public.duty_assignments a on a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;

  if p_undo is not null and (
    v_before is distinct from p_expected
    or exists (
      select 1
      from jsonb_array_elements(p_items) i
      join public.assignment_changes later
        on later.role_id = (i ->> 'role_id')::uuid and later.date = (i ->> 'date')::date
      where later.change_set_id is distinct from p_undo
        and later.id > (select max(mine.id) from public.assignment_changes mine where mine.change_set_id = p_undo)
    )
  ) then
    return null;
  end if;

  v_set := public.set_assignments(p_items, p_source);

  if p_undo is not null then
    update public.duty_assignments a
      set actual_date = nullif(i ->> 'actual_date', '')::date,
        original_unit_id = nullif(i ->> 'original_unit_id', '')::uuid
      from jsonb_array_elements(p_items) i
      where a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;
  end if;

  select jsonb_agg(
      coalesce(to_jsonb(a), jsonb_build_object('role_id', i ->> 'role_id', 'date', i ->> 'date', 'value', ''))
      order by n
    ) into v_after
    from jsonb_array_elements(p_items) with ordinality as items (i, n)
    left join public.duty_assignments a on a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;

  return jsonb_build_object('change_set', v_set, 'before', v_before, 'after', v_after);
end;
$$;

create or replace function public.publish_filled_dates(p_board_id text, p_dates date[], p_from date, p_to date)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  v_filled date[];
  v_published integer;
begin
  if (p_board_id = any (public.editable_boards())) is not true then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select array_agg(distinct locked.date) into v_filled
  from (
    select a.date
    from public.duty_assignments a
    join public.duty_roles r on r.id = a.role_id
    where r.board_id = p_board_id
      and r.scheduled
      and (
        p_from between coalesce(r.valid_from, '-infinity') and coalesce(r.valid_to, 'infinity')
        or p_to between coalesce(r.valid_from, '-infinity') and coalesce(r.valid_to, 'infinity')
        or r.valid_from >= p_from
      )
      and a.date = any (p_dates)
    for share of a, r
  ) as locked;

  insert into public.duty_dates as d (board_id, date, status, published_at)
    select p_board_id, filled, 'published', now()
    from unnest(v_filled) as filled
    order by filled
  on conflict (board_id, date) do update set
    status = excluded.status,
    published_at = excluded.published_at
  where d.status = 'draft' and not d.skip;

  get diagnostics v_published = row_count;
  if v_published <> (select count(distinct asked) from unnest(p_dates) as asked) then
    raise exception 'duty dates changed' using errcode = 'PT409';
  end if;
  return now();
end;
$$;

create or replace function public.set_duty_dates_status(p_board_id text, p_dates date[], p_status text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (p_board_id = any (public.editable_boards())) is not true then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.duty_dates (board_id, date, status, published_at)
    select p_board_id, d, p_status, case when p_status = 'published' then now() end
    from unnest(p_dates) as d
  on conflict (board_id, date) do update set
    status = excluded.status,
    published_at = case when excluded.status = 'published'
      then coalesce(public.duty_dates.published_at, now()) else null end;
end;
$$;

create or replace function public.save_bulletin_draft(p_bulletin_id uuid, p_doc jsonb, p_base_revision integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_revision integer;
begin
  if not public.has_module_role('bulletin', 'editor') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.bulletin_drafts
    set doc = p_doc, revision = revision + 1, updated_at = now(), updated_by = (select auth.uid())
    where bulletin_id = p_bulletin_id and revision = p_base_revision
    returning revision into v_revision;
  if v_revision is null then
    raise exception '다른 곳에서 먼저 저장했어요' using errcode = '40001';
  end if;
  update public.bulletins set updated_at = now() where id = p_bulletin_id;
  return v_revision;
end;
$$;

create or replace function public.publish_bulletin(p_bulletin_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_doc jsonb;
  v_version_id uuid;
  v_no integer;
begin
  if not public.has_module_role('bulletin', 'editor') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform 1 from public.bulletins where id = p_bulletin_id for update;
  select doc into v_doc from public.bulletin_drafts where bulletin_id = p_bulletin_id;
  if v_doc is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select coalesce(max(version_no), 0) + 1 into v_no
    from public.bulletin_versions where bulletin_id = p_bulletin_id;
  insert into public.bulletin_versions (bulletin_id, version_no, doc, published_by, published_by_name)
    values (
      p_bulletin_id, v_no, v_doc, (select auth.uid()),
      (select nullif(display_name, '') from public.profiles where id = (select auth.uid()))
    )
    returning id into v_version_id;
  update public.bulletins
    set status = 'published', current_version_id = v_version_id, updated_at = now()
    where id = p_bulletin_id;
  return v_version_id;
end;
$$;

-- 섬김표와 봉사표
alter policy "duty_roles editable" on public.duty_roles
  using (board_id = any ((select public.editable_boards())::text[]))
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "duty_dates editable" on public.duty_dates
  using (board_id = any ((select public.editable_boards())::text[]))
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "candidates editors" on public.duty_role_candidates
  using (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])))
  with check (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])));
alter policy "absences editors" on public.candidate_absences
  using (candidate_id in (
    select c.id from public.duty_role_candidates c join public.duty_roles r on r.id = c.role_id
    where r.board_id = any ((select public.editable_boards())::text[])
  ))
  with check (candidate_id in (
    select c.id from public.duty_role_candidates c join public.duty_roles r on r.id = c.role_id
    where r.board_id = any ((select public.editable_boards())::text[])
  ));
alter policy "assignments insert" on public.duty_assignments
  with check (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])));
alter policy "assignments update" on public.duty_assignments
  using (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])))
  with check (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])));
alter policy "assignments delete" on public.duty_assignments
  using (role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[])));
alter policy "assignments readable when published" on public.duty_assignments
  using (
    role_id in (select id from public.duty_roles where board_id = any ((select public.editable_boards())::text[]))
    or exists (
      select 1 from public.duty_dates d join public.duty_roles r on r.board_id = d.board_id
      where r.id = duty_assignments.role_id and d.date = duty_assignments.date and d.status = 'published'
    )
  );
-- 지운 역할의 기록은 board_id가 비어 있어 어느 표인지 알 수 없다.
alter policy "changes readable" on public.assignment_changes
  using (
    was_published
    or board_id = any ((select public.editable_boards())::text[])
    or (board_id = '' and (select public.editable_boards()) @> array['serving', 'volunteer'])
  );
alter policy "cron runs editors read" on public.roster_cron_runs
  using (
    board_id = any ((select public.editable_boards())::text[])
    or (board_id is null and cardinality((select public.editable_boards())) > 0)
  );
alter policy "rule_documents editors insert" on public.rule_documents
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "rule_specs editors insert" on public.rule_specs
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "rule_specs editors read" on public.rule_specs
  using (board_id = any ((select public.editable_boards())::text[]));
alter policy "runs editors insert" on public.generation_runs
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "runs editors read" on public.generation_runs
  using (board_id = any ((select public.editable_boards())::text[]));
alter policy "runs editors update" on public.generation_runs
  using (board_id = any ((select public.editable_boards())::text[]))
  with check (board_id = any ((select public.editable_boards())::text[]));
alter policy "rule_assist_calls editors insert" on public.rule_assist_calls
  with check (user_id = (select auth.uid()) and board_id = any ((select public.editable_boards())::text[]));
alter policy "duty_boards editable" on public.duty_boards
  using ((select public.is_admin()) and (select public.editable_boards()) @> array['serving', 'volunteer'])
  with check ((select public.is_admin()) and (select public.editable_boards()) @> array['serving', 'volunteer']);

-- 사람과 팀
alter policy "people editable" on public.people
  using ((select public.has_module_role('people', 'editor')))
  with check ((select public.has_module_role('people', 'editor')));
alter policy "people_private editors" on public.people_private
  using ((select public.has_module_role('people', 'editor')))
  with check ((select public.has_module_role('people', 'editor')));
alter policy "units editable" on public.units
  using ((select public.has_module_role('people', 'editor')))
  with check ((select public.has_module_role('people', 'editor')));
alter policy "unit_names editable" on public.unit_names
  using ((select public.has_module_role('people', 'editor')))
  with check ((select public.has_module_role('people', 'editor')));
alter policy "unit_members editors" on public.unit_members
  using ((select public.has_module_role('people', 'editor')))
  with check ((select public.has_module_role('people', 'editor')));

-- 주보
alter policy "bulletins insert" on public.bulletins
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "bulletins readable" on public.bulletins
  using (status = 'published' or (select public.has_module_role('bulletin', 'editor')));
alter policy "bulletins update" on public.bulletins
  using ((select public.has_module_role('bulletin', 'editor')))
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "bulletins delete" on public.bulletins
  using ((select public.is_admin()) and (select public.has_module_role('bulletin', 'editor')));
alter policy "drafts editors" on public.bulletin_drafts
  using ((select public.has_module_role('bulletin', 'editor')))
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "templates editors" on public.bulletin_templates
  using ((select public.has_module_role('bulletin', 'editor')))
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "versions insert" on public.bulletin_versions
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "versions pdf update" on public.bulletin_versions
  using ((select public.has_module_role('bulletin', 'editor')))
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "bulletin_style_calls editors insert" on public.bulletin_style_calls
  with check (user_id = (select auth.uid()) and (select public.has_module_role('bulletin', 'editor')));
alter policy "settings editable" on public.church_settings
  using ((select public.has_module_role('bulletin', 'editor')))
  with check ((select public.has_module_role('bulletin', 'editor')));
alter policy "bulletin pdfs editors insert" on storage.objects
  with check (bucket_id = 'bulletin-pdfs' and (select public.has_module_role('bulletin', 'editor')));
alter policy "bulletin pdfs editors update" on storage.objects
  using (bucket_id = 'bulletin-pdfs' and (select public.has_module_role('bulletin', 'editor')))
  with check (bucket_id = 'bulletin-pdfs' and (select public.has_module_role('bulletin', 'editor')));
alter policy "bulletin images editors insert" on storage.objects
  with check (bucket_id = 'bulletin-images' and (select public.has_module_role('bulletin', 'editor')));
alter policy "bulletin images editors update" on storage.objects
  using (bucket_id = 'bulletin-images' and (select public.has_module_role('bulletin', 'editor')))
  with check (bucket_id = 'bulletin-images' and (select public.has_module_role('bulletin', 'editor')));

-- 기본 기능의 역할은 admin_set_module_role로만 바꾼다. 직접 지우면 자기 관리자 역할까지 지울 수 있다.
alter policy "module_members admin insert" on public.module_members
  with check ((select public.is_admin()) and module <> all (array['serving', 'volunteer', 'people', 'bulletin', 'accounts']));
alter policy "module_members admin delete" on public.module_members
  using ((select public.is_admin()) and module <> all (array['serving', 'volunteer', 'people', 'bulletin', 'accounts']));

-- 바꾸지 않은 정책이 남아 있으면 여기서 실패한다.
drop function public.is_editor();

do $$
declare
  v_before record;
  v_changed integer := 0;
begin
  for v_before in select * from abilities_before loop
    perform set_config(
      'request.jwt.claims',
      jsonb_build_object('sub', v_before.user_id, 'role', 'authenticated')::text,
      true
    );
    if public.is_admin() is distinct from v_before.admin
      or public.editable_boards() is distinct from (case when v_before.editor then array['serving', 'volunteer'] else '{}' end)
      or public.has_module_role('people', 'editor') is distinct from v_before.editor
      or public.has_module_role('bulletin', 'editor') is distinct from v_before.editor
      or exists (
        select 1 from public.module_members
        where user_id = v_before.user_id
          and module <> all (array['serving', 'volunteer', 'people', 'bulletin', 'accounts'])
          and public.has_module_role(module, role) <> (module || ':' || role = any (v_before.roles))
      )
    then
      v_changed := v_changed + 1;
    end if;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  if v_changed > 0 then
    raise exception '할 수 있는 일이 달라지는 계정이 %개라 권한을 옮기지 않았어요', v_changed;
  end if;
end;
$$;
