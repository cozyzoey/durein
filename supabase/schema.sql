


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE TYPE "public"."app_role" AS ENUM (
    'pending',
    'reader',
    'editor',
    'admin',
    'rejected'
);


ALTER TYPE "public"."app_role" OWNER TO "postgres";


CREATE TYPE "public"."prayer_position" AS ENUM (
    'director',
    'team_leader',
    'team_member'
);


ALTER TYPE "public"."prayer_position" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_change_member_role"("p_user_id" "uuid", "p_from" "public"."app_role", "p_to" "public"."app_role", "p_saved_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS timestamp with time zone
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_saved_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('public.admin_change_member_role', 0));
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) and p_to <> 'admin' then
    raise exception '자기 자신의 관리자 권한은 내릴 수 없어요' using errcode = '22023';
  end if;
  update public.profiles set role = p_to, updated_at = now()
  where id = p_user_id and role = p_from and (p_saved_at is null or updated_at = p_saved_at)
  returning updated_at into v_saved_at;
  if not found then
    raise exception 'member role changed' using errcode = 'PT409';
  end if;
  return v_saved_at;
end;
$$;


ALTER FUNCTION "public"."admin_change_member_role"("p_user_id" "uuid", "p_from" "public"."app_role", "p_to" "public"."app_role", "p_saved_at" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_list_members"() RETURNS TABLE("id" "uuid", "email" "text", "display_name" "text", "role" "public"."app_role", "person_id" "uuid", "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "last_sign_in_at" timestamp with time zone)
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.role, p.person_id, p.created_at, p.updated_at, u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at, p.id;
end;
$$;


ALTER FUNCTION "public"."admin_list_members"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_member_person"("p_user_id" "uuid", "p_person_id" "uuid") RETURNS timestamp with time zone
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_name text;
  v_old public.profiles;
  v_saved_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select name into v_name from public.people where id = p_person_id;
  if v_name is null then
    raise exception '명단에 없는 사람이에요' using errcode = '22023';
  end if;
  select * into v_old from public.profiles where id = p_user_id for update;
  if not found then
    raise exception '없는 계정이에요' using errcode = '22023';
  end if;
  if v_old.role::text = 'rejected' then
    raise exception '거절된 계정이에요' using errcode = '22023';
  end if;
  update public.profiles
  set person_id = p_person_id, display_name = v_name, updated_at = now()
  where id = p_user_id
  returning updated_at into v_saved_at;
  update public.assignment_changes
  set changed_by_name = v_name
  where changed_by = p_user_id
    and (changed_by_name is null or (v_old.person_id is not null and changed_by_name = v_old.display_name));
  return v_saved_at;
end;
$$;


ALTER FUNCTION "public"."admin_set_member_person"("p_user_id" "uuid", "p_person_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_member_role"("p_user_id" "uuid", "p_role" "public"."app_role") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  perform pg_advisory_xact_lock(hashtextextended('public.admin_change_member_role', 0));
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) and p_role <> 'admin' then
    raise exception '자기 자신의 관리자 권한은 내릴 수 없어요' using errcode = '22023';
  end if;
  update public.profiles set role = p_role, updated_at = now() where id = p_user_id;
end;
$$;


ALTER FUNCTION "public"."admin_set_member_role"("p_user_id" "uuid", "p_role" "public"."app_role") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_member_status"("p_user_id" "uuid", "p_from" "text", "p_to" "text", "p_saved_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS timestamp with time zone
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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
  perform set_config('app.keep_feature_roles', 'on', true);
  update public.profiles
  set role = case p_to when 'approved' then public.legacy_role(public.feature_roles(id)) else p_to::public.app_role end,
    updated_at = now()
  where id = p_user_id
    and case when role in ('pending', 'rejected') then role::text else 'approved' end = p_from
    and (p_saved_at is null or updated_at = p_saved_at)
  returning updated_at into v_saved_at;
  if not found then
    raise exception 'member status changed' using errcode = 'PT409';
  end if;
  perform set_config('app.keep_feature_roles', '', true);
  return v_saved_at;
end;
$$;


ALTER FUNCTION "public"."admin_set_member_status"("p_user_id" "uuid", "p_from" "text", "p_to" "text", "p_saved_at" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_module_role"("p_user_id" "uuid", "p_module" "text", "p_role" "text", "p_on" boolean, "p_saved_at" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS timestamp with time zone
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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
  select role, updated_at into v_status, v_saved_at from public.profiles where id = p_user_id for update;
  if not found then
    raise exception '없는 계정이에요' using errcode = '22023';
  end if;
  if p_saved_at <> v_saved_at then
    raise exception 'member role changed' using errcode = 'PT409';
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
    updated_at = now()
  where id = p_user_id
  returning updated_at into v_saved_at;
  return v_saved_at;
end;
$$;


ALTER FUNCTION "public"."admin_set_module_role"("p_user_id" "uuid", "p_module" "text", "p_role" "text", "p_on" boolean, "p_saved_at" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_edit_items"("p_items" "jsonb") RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."can_edit_items"("p_items" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_unit_parent"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.kind <> 'team' then
    raise exception '팀만 부서 아래에 둘 수 있어요' using errcode = '22023';
  end if;
  if not exists (select 1 from public.units where id = new.parent_id and kind = 'department') then
    raise exception '부서 아래에만 둘 수 있어요' using errcode = '22023';
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."check_unit_parent"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."editable_boards"() RETURNS "text"[]
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select array(
    select board from unnest(array['serving', 'volunteer']) as board
    where public.has_module_role(board, 'editor')
  )
$$;


ALTER FUNCTION "public"."editable_boards"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."feature_roles"("p_user_id" "uuid") RETURNS "text"[]
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select array(
    select module || ':' || role from public.module_members
    where user_id = p_user_id
      and module || ':' || role in ('serving:editor', 'volunteer:editor', 'people:editor', 'bulletin:editor', 'accounts:admin')
    order by 1
  )
$$;


ALTER FUNCTION "public"."feature_roles"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.module_members m
    join public.profiles p on p.id = m.user_id
    where m.module = 'accounts' and m.role = 'admin' and p.role not in ('pending', 'rejected')
  )
$$;


ALTER FUNCTION "public"."has_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[] DEFAULT '{}'::"text"[]) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.module_members m
    join public.profiles p on p.id = m.user_id
    where m.user_id = (select auth.uid())
      and p.role not in ('pending', 'rejected')
      and m.module = p_module
      and (cardinality(p_roles) = 0 or m.role = any (p_roles))
  )
$$;


ALTER FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select public.has_module_role('accounts', 'admin')
$$;


ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_rejected"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role::text = 'rejected'
  )
$$;


ALTER FUNCTION "public"."is_rejected"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."keep_linked_person"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."keep_linked_person"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."keep_other_boards"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."keep_other_boards"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."legacy_role"("p_roles" "text"[]) RETURNS "public"."app_role"
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select case
    when 'accounts:admin' = any (p_roles) then 'admin'
    when cardinality(p_roles) > 0 then 'editor'
    else 'reader'
  end::public.app_role
$$;


ALTER FUNCTION "public"."legacy_role"("p_roles" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_assignment_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_role public.duty_roles;
  v_row public.duty_assignments;
  v_op text;
  v_set uuid;
  v_actor uuid := (select auth.uid());
begin
  if tg_op = 'DELETE' then
    v_row := old;
    v_op := 'delete';
  else
    v_row := new;
    v_op := lower(tg_op);
  end if;
  if tg_op = 'UPDATE' and old.value is not distinct from new.value then
    return new;
  end if;
  select * into v_role from public.duty_roles where id = v_row.role_id;
  v_set := nullif(current_setting('app.change_set', true), '')::uuid;
  insert into public.assignment_changes (
    board_id, role_id, role_name, date, op, old_value, new_value,
    source, change_set_id, reason, changed_by, changed_by_name, was_published
  ) values (
    coalesce(v_role.board_id, ''),
    v_row.role_id,
    coalesce(v_role.name, ''),
    v_row.date,
    v_op,
    case when tg_op = 'INSERT' then null else old.value end,
    case when tg_op = 'DELETE' then null else new.value end,
    coalesce(nullif(current_setting('app.change_source', true), ''), 'manual'),
    v_set,
    nullif(current_setting('app.change_reason', true), ''),
    v_actor,
    (select nullif(display_name, '') from public.profiles where id = v_actor),
    exists (
      select 1 from public.duty_dates d
      where d.board_id = v_role.board_id and d.date = v_row.date and d.status = 'published'
    )
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."log_assignment_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."move_rejected_person"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if new.role::text = 'rejected' then
    perform 1 from public.people where id = new.person_id for update;
    new.rejected_person_id := new.person_id;
    new.rejected_person_peers := array(
      select id from public.profiles
      where id <> new.id
        and (person_id = new.person_id or (rejected_person_id = new.person_id and new.id = any (rejected_person_peers)))
    );
    new.person_id := null;
    return new;
  end if;
  perform 1 from public.people where id = old.rejected_person_id for update;
  if not exists (
    select 1 from public.profiles
    where person_id = old.rejected_person_id and id <> new.id and id <> all (old.rejected_person_peers)
  ) then
    new.person_id := old.rejected_person_id;
  end if;
  new.rejected_person_id := null;
  new.rejected_person_peers := '{}';
  return new;
end;
$$;


ALTER FUNCTION "public"."move_rejected_person"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_feedback"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  perform public.notify_webhook('feedback', new.id);
  return null;
end;
$$;


ALTER FUNCTION "public"."notify_feedback"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_signup"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if exists (select 1 from public.profiles where id = new.id and role = 'pending') then
    perform public.notify_webhook('signup', new.id);
  end if;
  return null;
end;
$$;


ALTER FUNCTION "public"."notify_signup"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_webhook"("p_kind" "text", "p_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_url text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'orca_notify_url';
  if coalesce(v_url, '') <> '' then
    perform net.http_post(url := v_url, body := jsonb_build_object('kind', p_kind, 'id', p_id));
  end if;
exception when others then
  raise warning '알림을 보내지 못했어요 (%)', sqlstate;
end;
$$;


ALTER FUNCTION "public"."notify_webhook"("p_kind" "text", "p_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_claimed integer;
begin
  if now() >= timestamptz '2027-01-01 00:00:00+09' then
    raise exception '기도제목 운영이 끝났습니다' using errcode = 'insufficient_privilege';
  end if;

  if p_week_start is null or extract(dow from p_week_start) <> 0 then
    raise exception '주차 시작일은 일요일이어야 합니다: %', p_week_start
      using errcode = 'invalid_parameter_value';
  end if;

  if p_member_id is null then
    return;
  end if;

  insert into public.prayer_rollovers (week_start, member_id)
  values (p_week_start, p_member_id)
  on conflict (week_start, member_id) do nothing;

  get diagnostics v_claimed = row_count;
  if v_claimed = 0 then
    return;
  end if;

  if exists (
    select 1 from public.prayer_requests
    where member_id = p_member_id and week_start = p_week_start
  ) then
    return;
  end if;

  insert into public.prayer_requests (member_id, content, display_order, series_id, week_start)
  select member_id, content, display_order, series_id, p_week_start
  from public.prayer_requests
  where week_start = p_week_start - 7
    and member_id = p_member_id
    and answered_at is null
  on conflict (series_id, week_start) do nothing;
end;
$$;


ALTER FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."publish_bulletin"("p_bulletin_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."publish_bulletin"("p_bulletin_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."publish_filled_dates"("p_board_id" "text", "p_dates" "date"[], "p_from" "date", "p_to" "date") RETURNS timestamp with time zone
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."publish_filled_dates"("p_board_id" "text", "p_dates" "date"[], "p_from" "date", "p_to" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revert_assignment_change"("p_change_id" bigint) RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  v_change public.assignment_changes;
begin
  select * into v_change from public.assignment_changes where id = p_change_id;
  if not found or v_change.role_id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return public.set_assignments(
    jsonb_build_array(jsonb_build_object(
      'role_id', v_change.role_id,
      'date', v_change.date,
      'value', coalesce(v_change.old_value, '')
    )),
    'revert',
    '되돌리기 #' || p_change_id
  );
end;
$$;


ALTER FUNCTION "public"."revert_assignment_change"("p_change_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_assignments"("p_items" "jsonb", "p_source" "text" DEFAULT 'manual'::"text", "p_undo" "uuid" DEFAULT NULL::"uuid", "p_expected" "jsonb" DEFAULT NULL::"jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."save_assignments"("p_items" "jsonb", "p_source" "text", "p_undo" "uuid", "p_expected" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_bulletin_draft"("p_bulletin_id" "uuid", "p_doc" "jsonb", "p_base_revision" integer) RETURNS integer
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."save_bulletin_draft"("p_bulletin_id" "uuid", "p_doc" "jsonb", "p_base_revision" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_assignments"("p_items" "jsonb", "p_source" "text" DEFAULT 'manual'::"text", "p_reason" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."set_assignments"("p_items" "jsonb", "p_source" "text", "p_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_duty_dates_status"("p_board_id" "text", "p_dates" "date"[], "p_status" "text") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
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


ALTER FUNCTION "public"."set_duty_dates_status"("p_board_id" "text", "p_dates" "date"[], "p_status" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_my_name"("p_name" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := left(btrim(p_name), 40);
  v_role text;
  v_people uuid[];
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(v_name, '') = '' then
    raise exception '이름이 비어 있어요' using errcode = '22023';
  end if;
  select role::text into v_role from public.profiles where id = v_uid for update;
  if v_role = 'rejected' then
    raise exception '거절된 계정이에요' using errcode = 'PT403';
  end if;
  select array_agg(id) into v_people
  from public.people
  where active and replace(name, ' ', '') = replace(v_name, ' ', '');
  perform 1 from public.people where cardinality(v_people) = 1 and id = v_people[1] for update;
  if cardinality(v_people) <> 1
    or exists (select 1 from public.profiles where person_id = v_people[1] and id <> v_uid) then
    v_people := null;
  end if;
  update public.profiles
  set display_name = v_name, person_id = coalesce(person_id, v_people[1]), updated_at = now()
  where id = v_uid;
end;
$$;


ALTER FUNCTION "public"."set_my_name"("p_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."submit_feedback"("p_content" "text", "p_page_url" "text" DEFAULT NULL::"text", "p_user_agent" "text" DEFAULT NULL::"text", "p_app_version" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text;
  v_hash text;
  v_content text := btrim(coalesce(p_content, ''));
begin
  if length(v_content) = 0 or length(v_content) > 4000 then
    raise exception '내용을 확인해 주세요' using errcode = '22023';
  end if;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1),
    'unknown'
  );
  v_hash := encode(extensions.digest('durein-feedback:' || btrim(v_ip), 'sha256'), 'hex');
  if (select count(*) from public.feedback where ip_hash = v_hash and created_at > now() - interval '10 minutes') >= 3 then
    raise exception '잠시 후 다시 보내 주세요' using errcode = '53400';
  end if;
  if (select count(*) from public.feedback where created_at > now() - interval '1 day') >= 200 then
    raise exception '잠시 후 다시 보내 주세요' using errcode = '53400';
  end if;
  insert into public.feedback (content, page_url, user_agent, app_version, user_id, ip_hash, status)
  values (
    v_content,
    left(p_page_url, 500),
    left(p_user_agent, 500),
    left(p_app_version, 50),
    (select auth.uid()),
    v_hash,
    case when (length(v_content) - length(replace(v_content, 'http', ''))) / 4 >= 3 then 'hold' else 'new' end
  );
end;
$$;


ALTER FUNCTION "public"."submit_feedback"("p_content" "text", "p_page_url" "text", "p_user_agent" "text", "p_app_version" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_module_roles"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_old text[] := public.feature_roles(new.id);
  v_new text[];
begin
  v_new := case
    when new.role = 'pending' then '{}'
    when new.role = 'rejected' and old.role <> 'rejected'
      and current_setting('app.keep_feature_roles', true) is distinct from 'on' then '{}'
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
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."sync_module_roles"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."unit_memberships_for_name"("p_name" "text") RETURNS TABLE("unit_id" "uuid", "valid_from" "date", "valid_to" "date")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  with mine as (
    select m.unit_id, m.valid_from, m.valid_to
    from public.unit_members m
    join public.people p on p.id = m.person_id
    where btrim(p_name) <> '' and p.name = btrim(p_name)
  )
  select unit_id, valid_from, valid_to from mine
  union
  select u.parent_id, mine.valid_from, mine.valid_to
  from mine
  join public.units u on u.id = mine.unit_id
  where u.parent_id is not null
$$;


ALTER FUNCTION "public"."unit_memberships_for_name"("p_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."unit_name_at"("p_unit_id" "uuid", "p_date" "date") RETURNS "text"
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select name from public.unit_names
  where unit_id = p_unit_id and valid_from <= coalesce(p_date, current_date)
  order by valid_from desc
  limit 1
$$;


ALTER FUNCTION "public"."unit_name_at"("p_unit_id" "uuid", "p_date" "date") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."assignment_changes" (
    "id" bigint NOT NULL,
    "changed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "board_id" "text" NOT NULL,
    "role_id" "uuid",
    "role_name" "text" NOT NULL,
    "date" "date" NOT NULL,
    "op" "text" NOT NULL,
    "old_value" "text",
    "new_value" "text",
    "source" "text" DEFAULT 'manual'::"text" NOT NULL,
    "change_set_id" "uuid",
    "reason" "text",
    "changed_by" "uuid",
    "changed_by_name" "text",
    "was_published" boolean DEFAULT false NOT NULL,
    CONSTRAINT "assignment_changes_op_check" CHECK (("op" = ANY (ARRAY['insert'::"text", 'update'::"text", 'delete'::"text"])))
);


ALTER TABLE "public"."assignment_changes" OWNER TO "postgres";


COMMENT ON TABLE "public"."assignment_changes" IS '[섬김표·봉사표] 배정 변경 이력. 트리거가 남긴다';



ALTER TABLE "public"."assignment_changes" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."assignment_changes_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."bulletin_drafts" (
    "bulletin_id" "uuid" NOT NULL,
    "doc" "jsonb" NOT NULL,
    "revision" integer DEFAULT 1 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


ALTER TABLE "public"."bulletin_drafts" OWNER TO "postgres";


COMMENT ON TABLE "public"."bulletin_drafts" IS '[주보] 편집 중인 주보 문서';



CREATE TABLE IF NOT EXISTS "public"."bulletin_style_calls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "model" "text" NOT NULL,
    "input_tokens" integer DEFAULT 0 NOT NULL,
    "output_tokens" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."bulletin_style_calls" OWNER TO "postgres";


COMMENT ON TABLE "public"."bulletin_style_calls" IS '[주보] 주보 꾸미기 도우미의 사용량';



CREATE TABLE IF NOT EXISTS "public"."bulletin_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "doc" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid",
    CONSTRAINT "bulletin_templates_name_check" CHECK ((("char_length"("name") >= 1) AND ("char_length"("name") <= 40)))
);


ALTER TABLE "public"."bulletin_templates" OWNER TO "postgres";


COMMENT ON TABLE "public"."bulletin_templates" IS '[주보] 주보 서식';



CREATE TABLE IF NOT EXISTS "public"."bulletin_versions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "bulletin_id" "uuid" NOT NULL,
    "version_no" integer NOT NULL,
    "doc" "jsonb" NOT NULL,
    "pdf_path" "text",
    "published_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "published_by" "uuid",
    "published_by_name" "text"
);


ALTER TABLE "public"."bulletin_versions" OWNER TO "postgres";


COMMENT ON TABLE "public"."bulletin_versions" IS '[주보] 발행한 주보. 고치지 않고 새 버전을 만든다';



CREATE TABLE IF NOT EXISTS "public"."bulletins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "date" "date" NOT NULL,
    "issue" "text" DEFAULT ''::"text" NOT NULL,
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "current_version_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_by" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "bulletins_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'published'::"text"])))
);


ALTER TABLE "public"."bulletins" OWNER TO "postgres";


COMMENT ON TABLE "public"."bulletins" IS '[주보] 날짜별 주보와 발행 상태';



CREATE TABLE IF NOT EXISTS "public"."candidate_absences" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "candidate_id" "uuid" NOT NULL,
    "date_from" "date" NOT NULL,
    "date_to" "date" NOT NULL,
    "note" "text",
    CONSTRAINT "candidate_absences_check" CHECK (("date_to" >= "date_from"))
);


ALTER TABLE "public"."candidate_absences" OWNER TO "postgres";


COMMENT ON TABLE "public"."candidate_absences" IS '[섬김표·봉사표] 후보가 맡을 수 없는 기간';



CREATE TABLE IF NOT EXISTS "public"."church_settings" (
    "key" "text" NOT NULL,
    "valid_from" "date" DEFAULT '1900-01-01'::"date" NOT NULL,
    "value" "jsonb" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."church_settings" OWNER TO "postgres";


COMMENT ON TABLE "public"."church_settings" IS '[공용] 교회 기본 정보. 적용 시작일별로 값을 둔다';



CREATE TABLE IF NOT EXISTS "public"."duty_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "role_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "value" "text" NOT NULL,
    "person_ids" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "unit_id" "uuid",
    "original_unit_id" "uuid",
    "actual_date" "date",
    "out_of_pool" boolean DEFAULT false NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid",
    CONSTRAINT "duty_assignments_value_check" CHECK (("length"("btrim"("value")) > 0))
);


ALTER TABLE "public"."duty_assignments" OWNER TO "postgres";


COMMENT ON TABLE "public"."duty_assignments" IS '[섬김표·봉사표] 날짜와 역할별 배정. set_assignments로만 바꾼다';



CREATE TABLE IF NOT EXISTS "public"."duty_boards" (
    "id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "sort" integer DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."duty_boards" OWNER TO "postgres";


COMMENT ON TABLE "public"."duty_boards" IS '[섬김표·봉사표] 표 종류. serving은 섬김표, volunteer는 봉사표';



CREATE TABLE IF NOT EXISTS "public"."duty_dates" (
    "board_id" "text" NOT NULL,
    "date" "date" NOT NULL,
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "label" "text",
    "skip" boolean DEFAULT false NOT NULL,
    "published_at" timestamp with time zone,
    CONSTRAINT "duty_dates_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'published'::"text"])))
);


ALTER TABLE "public"."duty_dates" OWNER TO "postgres";


COMMENT ON TABLE "public"."duty_dates" IS '[섬김표·봉사표] 표의 날짜와 공개 여부';



CREATE TABLE IF NOT EXISTS "public"."duty_role_candidates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "role_id" "uuid" NOT NULL,
    "person_id" "uuid",
    "unit_id" "uuid",
    "label" "text",
    "position" integer DEFAULT 0 NOT NULL,
    "is_primary" boolean DEFAULT false NOT NULL,
    "valid_from" "date" DEFAULT '1900-01-01'::"date" NOT NULL,
    "valid_to" "date",
    CONSTRAINT "duty_role_candidates_check" CHECK (("num_nonnulls"("person_id", "unit_id", "label") = 1))
);


ALTER TABLE "public"."duty_role_candidates" OWNER TO "postgres";


COMMENT ON TABLE "public"."duty_role_candidates" IS '[섬김표·봉사표] 역할을 맡을 수 있는 사람과 팀';



CREATE TABLE IF NOT EXISTS "public"."duty_roles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "group_name" "text" DEFAULT ''::"text" NOT NULL,
    "day_offset" integer DEFAULT 0 NOT NULL,
    "bulletin_week_offset" integer DEFAULT 0 NOT NULL,
    "scheduled" boolean DEFAULT true NOT NULL,
    "sort" integer DEFAULT 0 NOT NULL,
    "valid_from" "date",
    "valid_to" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."duty_roles" OWNER TO "postgres";


COMMENT ON TABLE "public"."duty_roles" IS '[섬김표·봉사표] 표의 역할';



CREATE TABLE IF NOT EXISTS "public"."feedback" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "content" "text" NOT NULL,
    "page_url" "text",
    "user_agent" "text",
    "app_version" "text",
    "user_id" "uuid",
    "ip_hash" "text",
    "status" "text" DEFAULT 'new'::"text" NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "admin_note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "feedback_content_check" CHECK ((("length"("content") >= 1) AND ("length"("content") <= 4000))),
    CONSTRAINT "feedback_status_check" CHECK (("status" = ANY (ARRAY['new'::"text", 'reviewing'::"text", 'planned'::"text", 'done'::"text", 'hold'::"text"])))
);


ALTER TABLE "public"."feedback" OWNER TO "postgres";


COMMENT ON TABLE "public"."feedback" IS '[공용] 앱에서 받은 의견';



CREATE TABLE IF NOT EXISTS "public"."generation_runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rule_spec_id" "uuid",
    "board_id" "text" NOT NULL,
    "range_from" "date" NOT NULL,
    "range_to" "date" NOT NULL,
    "roster" "jsonb" NOT NULL,
    "calendar" "jsonb" NOT NULL,
    "carry_in" "jsonb" NOT NULL,
    "seed" "text" NOT NULL,
    "engine_version" "text" NOT NULL,
    "result" "jsonb" NOT NULL,
    "warnings" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "applied_change_set" "uuid",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "rule_document_id" "uuid",
    "published" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."generation_runs" OWNER TO "postgres";


COMMENT ON TABLE "public"."generation_runs" IS '[섬김표·봉사표] 규칙으로 배정을 만든 실행 기록';



CREATE TABLE IF NOT EXISTS "public"."module_members" (
    "module" "text" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "module_members_module_check" CHECK (("module" ~ '^[a-z]+$'::"text")),
    CONSTRAINT "module_members_role_check" CHECK (("role" ~ '^[a-z_]+$'::"text"))
);


ALTER TABLE "public"."module_members" OWNER TO "postgres";


COMMENT ON TABLE "public"."module_members" IS '[공용] 기능별 역할. 권한은 이 표로 확인한다. 역할 이름은 각 메뉴의 module.ts가 정한다';



CREATE TABLE IF NOT EXISTS "public"."people" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "title" "text",
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."people" OWNER TO "postgres";


COMMENT ON TABLE "public"."people" IS '[공용] 교인. 이름과 직분';



CREATE TABLE IF NOT EXISTS "public"."people_private" (
    "person_id" "uuid" NOT NULL,
    "phone" "text",
    "note" "text"
);


ALTER TABLE "public"."people_private" OWNER TO "postgres";


COMMENT ON TABLE "public"."people_private" IS '[공용] 교인 연락처와 메모. 사람·팀 편집자만 읽는다';



CREATE TABLE IF NOT EXISTS "public"."prayer_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" character varying(50) NOT NULL,
    "position" "public"."prayer_position" DEFAULT 'team_member'::"public"."prayer_position",
    "team_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."prayer_members" OWNER TO "postgres";


COMMENT ON TABLE "public"."prayer_members" IS '[기도제목] 기도제목을 올리는 청년부 사람. people과 연결하지 않는다';



CREATE TABLE IF NOT EXISTS "public"."prayer_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_id" "uuid" NOT NULL,
    "content" "text" NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "week_start" "date" NOT NULL,
    "answered_at" timestamp with time zone,
    "series_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."prayer_requests" OWNER TO "postgres";


COMMENT ON TABLE "public"."prayer_requests" IS '[기도제목] 주차별 기도제목. week_start는 일요일이고, 다음 주로 넘어온 글은 series_id가 같다';



CREATE TABLE IF NOT EXISTS "public"."prayer_rollovers" (
    "week_start" "date" NOT NULL,
    "member_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."prayer_rollovers" OWNER TO "postgres";


COMMENT ON TABLE "public"."prayer_rollovers" IS '[기도제목] 지난주 글을 이번 주로 가져온 기록. prayer_ensure_member_week만 쓴다';



CREATE TABLE IF NOT EXISTS "public"."prayer_teams" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" character varying(50) NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."prayer_teams" OWNER TO "postgres";


COMMENT ON TABLE "public"."prayer_teams" IS '[기도제목] 청년부 팀. SQL로만 바꾼다';



CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "display_name" "text" DEFAULT ''::"text" NOT NULL,
    "role" "public"."app_role" DEFAULT 'pending'::"public"."app_role" NOT NULL,
    "person_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "rejected_person_id" "uuid",
    "rejected_person_peers" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "replaced_roles" "text"[] DEFAULT '{}'::"text"[] NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON TABLE "public"."profiles" IS '[공용] 로그인 계정과 권한. people과 연결된다';



COMMENT ON COLUMN "public"."profiles"."role" IS '계정 상태. pending과 rejected는 역할이 있어도 쓰지 못한다. reader, editor, admin은 module_members의 요약이고 권한 확인에는 쓰지 않는다';



COMMENT ON COLUMN "public"."profiles"."rejected_person_id" IS '거절할 때 푼 교인. 거절을 되돌리면 다시 연결한다';



COMMENT ON COLUMN "public"."profiles"."rejected_person_peers" IS '거절하기 전부터 그 교인에 함께 연결돼 있던 계정. 되돌릴 때 새로 연결된 계정과 구분한다';



COMMENT ON COLUMN "public"."profiles"."replaced_roles" IS 'role이 마지막으로 바뀌기 전의 기능별 역할. 이전 앱에서 되돌리면 그대로 복원한다';



CREATE TABLE IF NOT EXISTS "public"."roster_cron_runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "ran_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "run_date" "date" NOT NULL,
    "board_id" "text",
    "status" "text" NOT NULL,
    "filled" integer DEFAULT 0 NOT NULL,
    "published" boolean,
    "issues" integer,
    "message" "text",
    CONSTRAINT "roster_cron_runs_status_check" CHECK (("status" = ANY (ARRAY['filled'::"text", 'nothing'::"text", 'skipped'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."roster_cron_runs" OWNER TO "postgres";


COMMENT ON TABLE "public"."roster_cron_runs" IS '[섬김표·봉사표] 매주 자동 배정의 실행 기록';



CREATE TABLE IF NOT EXISTS "public"."rule_assist_calls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "board_id" "text" NOT NULL,
    "model" "text" NOT NULL,
    "input_tokens" integer DEFAULT 0 NOT NULL,
    "output_tokens" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."rule_assist_calls" OWNER TO "postgres";


COMMENT ON TABLE "public"."rule_assist_calls" IS '[섬김표·봉사표] 배정 규칙 도우미의 사용량';



CREATE TABLE IF NOT EXISTS "public"."rule_documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "text" NOT NULL,
    "version" integer NOT NULL,
    "body" "text" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "rule_documents_body_check" CHECK (("length"("body") <= 20000))
);


ALTER TABLE "public"."rule_documents" OWNER TO "postgres";


COMMENT ON TABLE "public"."rule_documents" IS '[섬김표·봉사표] 배정 규칙 문서. 고치지 않고 새 버전을 만든다';



CREATE TABLE IF NOT EXISTS "public"."rule_specs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "version" integer NOT NULL,
    "spec" "jsonb" NOT NULL,
    "spec_version" integer DEFAULT 1 NOT NULL,
    "engine_version" "text" NOT NULL,
    "valid_from" "date",
    "prompt" "text",
    "ai_summary" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."rule_specs" OWNER TO "postgres";


COMMENT ON TABLE "public"."rule_specs" IS '[섬김표·봉사표] 이전 방식의 배정 규칙';



CREATE TABLE IF NOT EXISTS "public"."sample_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "body" "text" DEFAULT ''::"text" NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "sample_notes_title_check" CHECK ((("char_length"("title") >= 1) AND ("char_length"("title") <= 100)))
);


ALTER TABLE "public"."sample_notes" OWNER TO "postgres";


COMMENT ON TABLE "public"."sample_notes" IS '[예제 메모] 새 메뉴의 본보기';



CREATE TABLE IF NOT EXISTS "public"."unit_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "unit_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "valid_from" "date" DEFAULT '1900-01-01'::"date" NOT NULL,
    "valid_to" "date",
    "is_leader" boolean DEFAULT false NOT NULL,
    CONSTRAINT "unit_members_check" CHECK ((("valid_to" IS NULL) OR ("valid_to" >= "valid_from")))
);


ALTER TABLE "public"."unit_members" OWNER TO "postgres";


COMMENT ON TABLE "public"."unit_members" IS '[공용] 부서와 팀의 기간별 소속. is_leader가 부서장이다';



CREATE TABLE IF NOT EXISTS "public"."unit_names" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "unit_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "valid_from" "date" DEFAULT '1900-01-01'::"date" NOT NULL
);


ALTER TABLE "public"."unit_names" OWNER TO "postgres";


COMMENT ON TABLE "public"."unit_names" IS '[공용] 부서와 팀 이름. 기간별로 이름이 바뀐 이력을 담는다';



CREATE TABLE IF NOT EXISTS "public"."units" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "kind" "text" NOT NULL,
    "active_from" "date",
    "active_to" "date",
    "merged_into" "uuid",
    "sort" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "parent_id" "uuid",
    CONSTRAINT "units_kind_check" CHECK (("kind" = ANY (ARRAY['team'::"text", 'department'::"text", 'group'::"text"])))
);


ALTER TABLE "public"."units" OWNER TO "postgres";


COMMENT ON TABLE "public"."units" IS '[공용] 부서, 팀, 모임. parent_id로 상위 부서를 가리킨다';



ALTER TABLE ONLY "public"."assignment_changes"
    ADD CONSTRAINT "assignment_changes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bulletin_drafts"
    ADD CONSTRAINT "bulletin_drafts_pkey" PRIMARY KEY ("bulletin_id");



ALTER TABLE ONLY "public"."bulletin_style_calls"
    ADD CONSTRAINT "bulletin_style_calls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bulletin_templates"
    ADD CONSTRAINT "bulletin_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bulletin_versions"
    ADD CONSTRAINT "bulletin_versions_bulletin_id_version_no_key" UNIQUE ("bulletin_id", "version_no");



ALTER TABLE ONLY "public"."bulletin_versions"
    ADD CONSTRAINT "bulletin_versions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bulletins"
    ADD CONSTRAINT "bulletins_date_key" UNIQUE ("date");



ALTER TABLE ONLY "public"."bulletins"
    ADD CONSTRAINT "bulletins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."candidate_absences"
    ADD CONSTRAINT "candidate_absences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."church_settings"
    ADD CONSTRAINT "church_settings_pkey" PRIMARY KEY ("key", "valid_from");



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_role_id_date_key" UNIQUE ("role_id", "date");



ALTER TABLE ONLY "public"."duty_boards"
    ADD CONSTRAINT "duty_boards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."duty_dates"
    ADD CONSTRAINT "duty_dates_pkey" PRIMARY KEY ("board_id", "date");



ALTER TABLE ONLY "public"."duty_role_candidates"
    ADD CONSTRAINT "duty_role_candidates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."duty_roles"
    ADD CONSTRAINT "duty_roles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."generation_runs"
    ADD CONSTRAINT "generation_runs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."module_members"
    ADD CONSTRAINT "module_members_pkey" PRIMARY KEY ("user_id", "module", "role");



ALTER TABLE ONLY "public"."people"
    ADD CONSTRAINT "people_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."people_private"
    ADD CONSTRAINT "people_private_pkey" PRIMARY KEY ("person_id");



ALTER TABLE ONLY "public"."prayer_members"
    ADD CONSTRAINT "prayer_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."prayer_requests"
    ADD CONSTRAINT "prayer_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."prayer_rollovers"
    ADD CONSTRAINT "prayer_rollovers_pkey" PRIMARY KEY ("week_start", "member_id");



ALTER TABLE ONLY "public"."prayer_teams"
    ADD CONSTRAINT "prayer_teams_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."prayer_teams"
    ADD CONSTRAINT "prayer_teams_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."roster_cron_runs"
    ADD CONSTRAINT "roster_cron_runs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rule_assist_calls"
    ADD CONSTRAINT "rule_assist_calls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rule_documents"
    ADD CONSTRAINT "rule_documents_board_id_version_key" UNIQUE ("board_id", "version");



ALTER TABLE ONLY "public"."rule_documents"
    ADD CONSTRAINT "rule_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rule_specs"
    ADD CONSTRAINT "rule_specs_board_id_name_version_key" UNIQUE ("board_id", "name", "version");



ALTER TABLE ONLY "public"."rule_specs"
    ADD CONSTRAINT "rule_specs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_notes"
    ADD CONSTRAINT "sample_notes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."unit_members"
    ADD CONSTRAINT "unit_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."unit_names"
    ADD CONSTRAINT "unit_names_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."unit_names"
    ADD CONSTRAINT "unit_names_unit_id_valid_from_key" UNIQUE ("unit_id", "valid_from");



ALTER TABLE ONLY "public"."units"
    ADD CONSTRAINT "units_pkey" PRIMARY KEY ("id");



CREATE INDEX "assignment_changes_board_idx" ON "public"."assignment_changes" USING "btree" ("board_id", "changed_at" DESC);



CREATE INDEX "assignment_changes_cell_idx" ON "public"."assignment_changes" USING "btree" ("role_id", "date");



CREATE INDEX "assignment_changes_set_idx" ON "public"."assignment_changes" USING "btree" ("change_set_id");



CREATE INDEX "bulletin_drafts_updated_by_idx" ON "public"."bulletin_drafts" USING "btree" ("updated_by");



CREATE INDEX "bulletin_style_calls_user_idx" ON "public"."bulletin_style_calls" USING "btree" ("user_id", "created_at" DESC);



CREATE INDEX "bulletin_templates_updated_by_idx" ON "public"."bulletin_templates" USING "btree" ("updated_by");



CREATE INDEX "bulletin_versions_published_by_idx" ON "public"."bulletin_versions" USING "btree" ("published_by");



CREATE INDEX "bulletins_created_by_idx" ON "public"."bulletins" USING "btree" ("created_by");



CREATE INDEX "bulletins_current_version_idx" ON "public"."bulletins" USING "btree" ("current_version_id");



CREATE INDEX "candidate_absences_candidate_idx" ON "public"."candidate_absences" USING "btree" ("candidate_id");



CREATE INDEX "duty_assignments_date_idx" ON "public"."duty_assignments" USING "btree" ("date");



CREATE INDEX "duty_assignments_original_unit_idx" ON "public"."duty_assignments" USING "btree" ("original_unit_id");



CREATE INDEX "duty_assignments_unit_idx" ON "public"."duty_assignments" USING "btree" ("unit_id");



CREATE INDEX "duty_assignments_updated_by_idx" ON "public"."duty_assignments" USING "btree" ("updated_by");



CREATE INDEX "duty_role_candidates_person_idx" ON "public"."duty_role_candidates" USING "btree" ("person_id");



CREATE INDEX "duty_role_candidates_role_idx" ON "public"."duty_role_candidates" USING "btree" ("role_id");



CREATE INDEX "duty_role_candidates_unit_idx" ON "public"."duty_role_candidates" USING "btree" ("unit_id");



CREATE INDEX "duty_roles_board_idx" ON "public"."duty_roles" USING "btree" ("board_id", "sort");



CREATE INDEX "feedback_created_idx" ON "public"."feedback" USING "btree" ("created_at" DESC);



CREATE INDEX "feedback_ip_idx" ON "public"."feedback" USING "btree" ("ip_hash", "created_at" DESC);



CREATE INDEX "feedback_user_idx" ON "public"."feedback" USING "btree" ("user_id");



CREATE INDEX "generation_runs_board_idx" ON "public"."generation_runs" USING "btree" ("board_id");



CREATE INDEX "generation_runs_created_by_idx" ON "public"."generation_runs" USING "btree" ("created_by");



CREATE INDEX "generation_runs_document_idx" ON "public"."generation_runs" USING "btree" ("rule_document_id");



CREATE INDEX "generation_runs_spec_idx" ON "public"."generation_runs" USING "btree" ("rule_spec_id");



CREATE INDEX "module_members_created_by_idx" ON "public"."module_members" USING "btree" ("created_by");



CREATE INDEX "people_name_idx" ON "public"."people" USING "btree" ("name");



CREATE INDEX "prayer_members_name_idx" ON "public"."prayer_members" USING "btree" ("name");



CREATE INDEX "prayer_members_team_id_idx" ON "public"."prayer_members" USING "btree" ("team_id");



CREATE INDEX "prayer_requests_member_id_idx" ON "public"."prayer_requests" USING "btree" ("member_id");



CREATE UNIQUE INDEX "prayer_requests_series_week_idx" ON "public"."prayer_requests" USING "btree" ("series_id", "week_start");



CREATE INDEX "prayer_requests_week_start_idx" ON "public"."prayer_requests" USING "btree" ("week_start");



CREATE INDEX "prayer_rollovers_member_id_idx" ON "public"."prayer_rollovers" USING "btree" ("member_id");



CREATE INDEX "profiles_person_id_idx" ON "public"."profiles" USING "btree" ("person_id");



CREATE INDEX "profiles_rejected_person_id_idx" ON "public"."profiles" USING "btree" ("rejected_person_id");



CREATE INDEX "roster_cron_runs_board_idx" ON "public"."roster_cron_runs" USING "btree" ("board_id");



CREATE INDEX "roster_cron_runs_ran_at_idx" ON "public"."roster_cron_runs" USING "btree" ("ran_at" DESC);



CREATE INDEX "rule_assist_calls_board_idx" ON "public"."rule_assist_calls" USING "btree" ("board_id");



CREATE INDEX "rule_assist_calls_user_idx" ON "public"."rule_assist_calls" USING "btree" ("user_id", "created_at" DESC);



CREATE INDEX "rule_documents_created_by_idx" ON "public"."rule_documents" USING "btree" ("created_by");



CREATE INDEX "rule_specs_created_by_idx" ON "public"."rule_specs" USING "btree" ("created_by");



CREATE INDEX "sample_notes_created_by_idx" ON "public"."sample_notes" USING "btree" ("created_by");



CREATE INDEX "unit_members_person_idx" ON "public"."unit_members" USING "btree" ("person_id");



CREATE INDEX "unit_members_unit_idx" ON "public"."unit_members" USING "btree" ("unit_id");



CREATE INDEX "units_merged_into_idx" ON "public"."units" USING "btree" ("merged_into");



CREATE INDEX "units_parent_id_idx" ON "public"."units" USING "btree" ("parent_id");



CREATE OR REPLACE TRIGGER "duty_assignments_log" AFTER INSERT OR DELETE OR UPDATE ON "public"."duty_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."log_assignment_change"();



CREATE OR REPLACE TRIGGER "feedback_notify" AFTER INSERT ON "public"."feedback" FOR EACH ROW EXECUTE FUNCTION "public"."notify_feedback"();



CREATE OR REPLACE TRIGGER "people_keep_linked_person" BEFORE DELETE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "public"."keep_linked_person"();



CREATE OR REPLACE TRIGGER "people_keep_other_boards" BEFORE DELETE ON "public"."people" FOR EACH ROW EXECUTE FUNCTION "public"."keep_other_boards"();



CREATE OR REPLACE TRIGGER "profiles_move_rejected_person" BEFORE UPDATE OF "role" ON "public"."profiles" FOR EACH ROW WHEN (((("old"."role")::"text" = 'rejected'::"text") <> (("new"."role")::"text" = 'rejected'::"text"))) EXECUTE FUNCTION "public"."move_rejected_person"();



CREATE OR REPLACE TRIGGER "profiles_sync_module_roles" BEFORE UPDATE OF "role" ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."sync_module_roles"();



CREATE OR REPLACE TRIGGER "units_check_parent" BEFORE INSERT OR UPDATE OF "parent_id", "kind" ON "public"."units" FOR EACH ROW EXECUTE FUNCTION "public"."check_unit_parent"();



CREATE OR REPLACE TRIGGER "units_keep_other_boards" BEFORE DELETE ON "public"."units" FOR EACH ROW EXECUTE FUNCTION "public"."keep_other_boards"();



ALTER TABLE ONLY "public"."bulletin_drafts"
    ADD CONSTRAINT "bulletin_drafts_bulletin_id_fkey" FOREIGN KEY ("bulletin_id") REFERENCES "public"."bulletins"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bulletin_drafts"
    ADD CONSTRAINT "bulletin_drafts_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."bulletin_style_calls"
    ADD CONSTRAINT "bulletin_style_calls_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bulletin_templates"
    ADD CONSTRAINT "bulletin_templates_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."bulletin_versions"
    ADD CONSTRAINT "bulletin_versions_bulletin_id_fkey" FOREIGN KEY ("bulletin_id") REFERENCES "public"."bulletins"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bulletin_versions"
    ADD CONSTRAINT "bulletin_versions_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."bulletins"
    ADD CONSTRAINT "bulletins_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."bulletins"
    ADD CONSTRAINT "bulletins_current_version_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."bulletin_versions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."candidate_absences"
    ADD CONSTRAINT "candidate_absences_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "public"."duty_role_candidates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_original_unit_id_fkey" FOREIGN KEY ("original_unit_id") REFERENCES "public"."units"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."duty_roles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."duty_assignments"
    ADD CONSTRAINT "duty_assignments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."duty_dates"
    ADD CONSTRAINT "duty_dates_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_role_candidates"
    ADD CONSTRAINT "duty_role_candidates_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_role_candidates"
    ADD CONSTRAINT "duty_role_candidates_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."duty_roles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_role_candidates"
    ADD CONSTRAINT "duty_role_candidates_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."duty_roles"
    ADD CONSTRAINT "duty_roles_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."feedback"
    ADD CONSTRAINT "feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."generation_runs"
    ADD CONSTRAINT "generation_runs_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."generation_runs"
    ADD CONSTRAINT "generation_runs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."generation_runs"
    ADD CONSTRAINT "generation_runs_rule_document_id_fkey" FOREIGN KEY ("rule_document_id") REFERENCES "public"."rule_documents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."generation_runs"
    ADD CONSTRAINT "generation_runs_rule_spec_id_fkey" FOREIGN KEY ("rule_spec_id") REFERENCES "public"."rule_specs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."module_members"
    ADD CONSTRAINT "module_members_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."module_members"
    ADD CONSTRAINT "module_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."people_private"
    ADD CONSTRAINT "people_private_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."prayer_members"
    ADD CONSTRAINT "prayer_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "public"."prayer_teams"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."prayer_requests"
    ADD CONSTRAINT "prayer_requests_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."prayer_members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."prayer_rollovers"
    ADD CONSTRAINT "prayer_rollovers_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."prayer_members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_rejected_person_id_fkey" FOREIGN KEY ("rejected_person_id") REFERENCES "public"."people"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."roster_cron_runs"
    ADD CONSTRAINT "roster_cron_runs_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_assist_calls"
    ADD CONSTRAINT "rule_assist_calls_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_assist_calls"
    ADD CONSTRAINT "rule_assist_calls_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_documents"
    ADD CONSTRAINT "rule_documents_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_documents"
    ADD CONSTRAINT "rule_documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rule_specs"
    ADD CONSTRAINT "rule_specs_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."duty_boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_specs"
    ADD CONSTRAINT "rule_specs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."sample_notes"
    ADD CONSTRAINT "sample_notes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."unit_members"
    ADD CONSTRAINT "unit_members_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."unit_members"
    ADD CONSTRAINT "unit_members_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."unit_names"
    ADD CONSTRAINT "unit_names_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."units"
    ADD CONSTRAINT "units_merged_into_fkey" FOREIGN KEY ("merged_into") REFERENCES "public"."units"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."units"
    ADD CONSTRAINT "units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."units"("id") ON DELETE SET NULL;



CREATE POLICY "absences editors" ON "public"."candidate_absences" TO "authenticated" USING (("candidate_id" IN ( SELECT "c"."id"
   FROM ("public"."duty_role_candidates" "c"
     JOIN "public"."duty_roles" "r" ON (("r"."id" = "c"."role_id")))
  WHERE ("r"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))))) WITH CHECK (("candidate_id" IN ( SELECT "c"."id"
   FROM ("public"."duty_role_candidates" "c"
     JOIN "public"."duty_roles" "r" ON (("r"."id" = "c"."role_id")))
  WHERE ("r"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))));



ALTER TABLE "public"."assignment_changes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "assignments delete" ON "public"."duty_assignments" FOR DELETE TO "authenticated" USING (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))));



CREATE POLICY "assignments insert" ON "public"."duty_assignments" FOR INSERT TO "authenticated" WITH CHECK (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))));



CREATE POLICY "assignments readable when published" ON "public"."duty_assignments" FOR SELECT TO "authenticated", "anon" USING ((("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))) OR (EXISTS ( SELECT 1
   FROM ("public"."duty_dates" "d"
     JOIN "public"."duty_roles" "r" ON (("r"."board_id" = "d"."board_id")))
  WHERE (("r"."id" = "duty_assignments"."role_id") AND ("d"."date" = "duty_assignments"."date") AND ("d"."status" = 'published'::"text"))))));



CREATE POLICY "assignments update" ON "public"."duty_assignments" FOR UPDATE TO "authenticated" USING (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))))) WITH CHECK (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))));



ALTER TABLE "public"."bulletin_drafts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bulletin_style_calls" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "bulletin_style_calls editors insert" ON "public"."bulletin_style_calls" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")));



CREATE POLICY "bulletin_style_calls own read" ON "public"."bulletin_style_calls" FOR SELECT TO "authenticated" USING (((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND (NOT ( SELECT "public"."is_rejected"() AS "is_rejected"))) OR ( SELECT "public"."is_admin"() AS "is_admin")));



ALTER TABLE "public"."bulletin_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bulletin_versions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bulletins" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "bulletins delete" ON "public"."bulletins" FOR DELETE TO "authenticated" USING ((( SELECT "public"."is_admin"() AS "is_admin") AND ( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")));



CREATE POLICY "bulletins insert" ON "public"."bulletins" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "bulletins readable" ON "public"."bulletins" FOR SELECT TO "authenticated", "anon" USING ((("status" = 'published'::"text") OR ( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")));



CREATE POLICY "bulletins update" ON "public"."bulletins" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



ALTER TABLE "public"."candidate_absences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "candidates editors" ON "public"."duty_role_candidates" TO "authenticated" USING (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))))) WITH CHECK (("role_id" IN ( SELECT "duty_roles"."id"
   FROM "public"."duty_roles"
  WHERE ("duty_roles"."board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])))));



CREATE POLICY "candidates readable" ON "public"."duty_role_candidates" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "changes readable" ON "public"."assignment_changes" FOR SELECT TO "authenticated", "anon" USING (("was_published" OR ("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])) OR (("board_id" = ''::"text") AND (( SELECT "public"."editable_boards"() AS "editable_boards") @> ARRAY['serving'::"text", 'volunteer'::"text"]))));



ALTER TABLE "public"."church_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cron runs editors read" ON "public"."roster_cron_runs" FOR SELECT TO "authenticated" USING ((("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])) OR (("board_id" IS NULL) AND ("cardinality"(( SELECT "public"."editable_boards"() AS "editable_boards")) > 0))));



CREATE POLICY "drafts editors" ON "public"."bulletin_drafts" TO "authenticated" USING (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



ALTER TABLE "public"."duty_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."duty_boards" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "duty_boards editable" ON "public"."duty_boards" TO "authenticated" USING ((( SELECT "public"."is_admin"() AS "is_admin") AND (( SELECT "public"."editable_boards"() AS "editable_boards") @> ARRAY['serving'::"text", 'volunteer'::"text"]))) WITH CHECK ((( SELECT "public"."is_admin"() AS "is_admin") AND (( SELECT "public"."editable_boards"() AS "editable_boards") @> ARRAY['serving'::"text", 'volunteer'::"text"])));



CREATE POLICY "duty_boards readable" ON "public"."duty_boards" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."duty_dates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "duty_dates editable" ON "public"."duty_dates" TO "authenticated" USING (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))) WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "duty_dates readable" ON "public"."duty_dates" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."duty_role_candidates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."duty_roles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "duty_roles editable" ON "public"."duty_roles" TO "authenticated" USING (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))) WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "duty_roles readable" ON "public"."duty_roles" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."feedback" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "feedback admin read" ON "public"."feedback" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_admin"() AS "is_admin"));



CREATE POLICY "feedback admin update" ON "public"."feedback" FOR UPDATE TO "authenticated" USING (( SELECT "public"."is_admin"() AS "is_admin")) WITH CHECK (( SELECT "public"."is_admin"() AS "is_admin"));



ALTER TABLE "public"."generation_runs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."module_members" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "module_members admin delete" ON "public"."module_members" FOR DELETE TO "authenticated" USING ((( SELECT "public"."is_admin"() AS "is_admin") AND ("module" <> ALL (ARRAY['serving'::"text", 'volunteer'::"text", 'people'::"text", 'bulletin'::"text", 'accounts'::"text"]))));



CREATE POLICY "module_members admin insert" ON "public"."module_members" FOR INSERT TO "authenticated" WITH CHECK ((( SELECT "public"."is_admin"() AS "is_admin") AND ("module" <> ALL (ARRAY['serving'::"text", 'volunteer'::"text", 'people'::"text", 'bulletin'::"text", 'accounts'::"text"]))));



CREATE POLICY "module_members read" ON "public"."module_members" FOR SELECT TO "authenticated" USING (((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND (NOT ( SELECT "public"."is_rejected"() AS "is_rejected"))) OR ( SELECT "public"."is_admin"() AS "is_admin")));



ALTER TABLE "public"."people" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "people editable" ON "public"."people" TO "authenticated" USING (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "people readable" ON "public"."people" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."people_private" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "people_private editors" ON "public"."people_private" TO "authenticated" USING (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



ALTER TABLE "public"."prayer_members" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "prayer_members insert" ON "public"."prayer_members" FOR INSERT TO "authenticated", "anon" WITH CHECK (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



CREATE POLICY "prayer_members readable" ON "public"."prayer_members" FOR SELECT TO "authenticated", "anon" USING (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



ALTER TABLE "public"."prayer_requests" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "prayer_requests delete" ON "public"."prayer_requests" FOR DELETE TO "authenticated", "anon" USING (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



CREATE POLICY "prayer_requests insert" ON "public"."prayer_requests" FOR INSERT TO "authenticated", "anon" WITH CHECK (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



CREATE POLICY "prayer_requests readable" ON "public"."prayer_requests" FOR SELECT TO "authenticated", "anon" USING (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



CREATE POLICY "prayer_requests update" ON "public"."prayer_requests" FOR UPDATE TO "authenticated", "anon" USING (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone)) WITH CHECK (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



ALTER TABLE "public"."prayer_rollovers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."prayer_teams" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "prayer_teams readable" ON "public"."prayer_teams" FOR SELECT TO "authenticated", "anon" USING (("now"() < '2026-12-31 15:00:00+00'::timestamp with time zone));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles self or admin" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));



ALTER TABLE "public"."roster_cron_runs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rule_assist_calls" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rule_assist_calls editors insert" ON "public"."rule_assist_calls" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))));



CREATE POLICY "rule_assist_calls own read" ON "public"."rule_assist_calls" FOR SELECT TO "authenticated" USING (((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND (NOT ( SELECT "public"."is_rejected"() AS "is_rejected"))) OR ( SELECT "public"."is_admin"() AS "is_admin")));



ALTER TABLE "public"."rule_documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rule_documents editors insert" ON "public"."rule_documents" FOR INSERT TO "authenticated" WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "rule_documents readable" ON "public"."rule_documents" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."rule_specs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rule_specs editors insert" ON "public"."rule_specs" FOR INSERT TO "authenticated" WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "rule_specs editors read" ON "public"."rule_specs" FOR SELECT TO "authenticated" USING (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "runs editors insert" ON "public"."generation_runs" FOR INSERT TO "authenticated" WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "runs editors read" ON "public"."generation_runs" FOR SELECT TO "authenticated" USING (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



CREATE POLICY "runs editors update" ON "public"."generation_runs" FOR UPDATE TO "authenticated" USING (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[]))) WITH CHECK (("board_id" = ANY (( SELECT "public"."editable_boards"() AS "editable_boards")::"text"[])));



ALTER TABLE "public"."sample_notes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sample_notes insert" ON "public"."sample_notes" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND ( SELECT "public"."has_module_role"('sample'::"text") AS "has_module_role")));



CREATE POLICY "sample_notes manager delete" ON "public"."sample_notes" FOR DELETE TO "authenticated" USING (( SELECT "public"."has_module_role"('sample'::"text", VARIADIC ARRAY['manager'::"text"]) AS "has_module_role"));



CREATE POLICY "sample_notes read" ON "public"."sample_notes" FOR SELECT TO "authenticated" USING ((( SELECT "public"."has_module_role"('sample'::"text", VARIADIC ARRAY['manager'::"text"]) AS "has_module_role") OR (("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND ( SELECT "public"."has_module_role"('sample'::"text") AS "has_module_role"))));



CREATE POLICY "settings editable" ON "public"."church_settings" TO "authenticated" USING (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "settings readable" ON "public"."church_settings" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "templates editors" ON "public"."bulletin_templates" TO "authenticated" USING (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



ALTER TABLE "public"."unit_members" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "unit_members editors" ON "public"."unit_members" TO "authenticated" USING (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



ALTER TABLE "public"."unit_names" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "unit_names editable" ON "public"."unit_names" TO "authenticated" USING (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "unit_names readable" ON "public"."unit_names" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."units" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "units editable" ON "public"."units" TO "authenticated" USING (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('people'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "units readable" ON "public"."units" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "versions insert" ON "public"."bulletin_versions" FOR INSERT TO "authenticated" WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "versions pdf update" ON "public"."bulletin_versions" FOR UPDATE TO "authenticated" USING (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role")) WITH CHECK (( SELECT "public"."has_module_role"('bulletin'::"text", VARIADIC ARRAY['editor'::"text"]) AS "has_module_role"));



CREATE POLICY "versions readable" ON "public"."bulletin_versions" FOR SELECT TO "authenticated", "anon" USING (true);



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_change_member_role"("p_user_id" "uuid", "p_from" "public"."app_role", "p_to" "public"."app_role", "p_saved_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_change_member_role"("p_user_id" "uuid", "p_from" "public"."app_role", "p_to" "public"."app_role", "p_saved_at" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_change_member_role"("p_user_id" "uuid", "p_from" "public"."app_role", "p_to" "public"."app_role", "p_saved_at" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_list_members"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_list_members"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_list_members"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_member_person"("p_user_id" "uuid", "p_person_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_member_person"("p_user_id" "uuid", "p_person_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_member_person"("p_user_id" "uuid", "p_person_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_member_role"("p_user_id" "uuid", "p_role" "public"."app_role") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_member_role"("p_user_id" "uuid", "p_role" "public"."app_role") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_member_role"("p_user_id" "uuid", "p_role" "public"."app_role") TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_member_status"("p_user_id" "uuid", "p_from" "text", "p_to" "text", "p_saved_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_member_status"("p_user_id" "uuid", "p_from" "text", "p_to" "text", "p_saved_at" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_member_status"("p_user_id" "uuid", "p_from" "text", "p_to" "text", "p_saved_at" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_module_role"("p_user_id" "uuid", "p_module" "text", "p_role" "text", "p_on" boolean, "p_saved_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_module_role"("p_user_id" "uuid", "p_module" "text", "p_role" "text", "p_on" boolean, "p_saved_at" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_module_role"("p_user_id" "uuid", "p_module" "text", "p_role" "text", "p_on" boolean, "p_saved_at" timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."can_edit_items"("p_items" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_edit_items"("p_items" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_edit_items"("p_items" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_unit_parent"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_unit_parent"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_unit_parent"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."editable_boards"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."editable_boards"() TO "anon";
GRANT ALL ON FUNCTION "public"."editable_boards"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."editable_boards"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."feature_roles"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."feature_roles"("p_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."has_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."has_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_admin"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[]) TO "service_role";
GRANT ALL ON FUNCTION "public"."has_module_role"("p_module" "text", VARIADIC "p_roles" "text"[]) TO "anon";



GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_rejected"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_rejected"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_rejected"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."keep_linked_person"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."keep_other_boards"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."legacy_role"("p_roles" "text"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."legacy_role"("p_roles" "text"[]) TO "service_role";



REVOKE ALL ON FUNCTION "public"."log_assignment_change"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."log_assignment_change"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."move_rejected_person"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."notify_feedback"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."notify_signup"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."notify_webhook"("p_kind" "text", "p_id" "uuid") FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."prayer_ensure_member_week"("p_week_start" "date", "p_member_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."publish_bulletin"("p_bulletin_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."publish_bulletin"("p_bulletin_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."publish_bulletin"("p_bulletin_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."publish_filled_dates"("p_board_id" "text", "p_dates" "date"[], "p_from" "date", "p_to" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."publish_filled_dates"("p_board_id" "text", "p_dates" "date"[], "p_from" "date", "p_to" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."publish_filled_dates"("p_board_id" "text", "p_dates" "date"[], "p_from" "date", "p_to" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."revert_assignment_change"("p_change_id" bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."revert_assignment_change"("p_change_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."revert_assignment_change"("p_change_id" bigint) TO "service_role";



REVOKE ALL ON FUNCTION "public"."save_assignments"("p_items" "jsonb", "p_source" "text", "p_undo" "uuid", "p_expected" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."save_assignments"("p_items" "jsonb", "p_source" "text", "p_undo" "uuid", "p_expected" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_assignments"("p_items" "jsonb", "p_source" "text", "p_undo" "uuid", "p_expected" "jsonb") TO "service_role";



REVOKE ALL ON FUNCTION "public"."save_bulletin_draft"("p_bulletin_id" "uuid", "p_doc" "jsonb", "p_base_revision" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."save_bulletin_draft"("p_bulletin_id" "uuid", "p_doc" "jsonb", "p_base_revision" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_bulletin_draft"("p_bulletin_id" "uuid", "p_doc" "jsonb", "p_base_revision" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_assignments"("p_items" "jsonb", "p_source" "text", "p_reason" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_assignments"("p_items" "jsonb", "p_source" "text", "p_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_assignments"("p_items" "jsonb", "p_source" "text", "p_reason" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_duty_dates_status"("p_board_id" "text", "p_dates" "date"[], "p_status" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_duty_dates_status"("p_board_id" "text", "p_dates" "date"[], "p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_duty_dates_status"("p_board_id" "text", "p_dates" "date"[], "p_status" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_my_name"("p_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_my_name"("p_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_my_name"("p_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."submit_feedback"("p_content" "text", "p_page_url" "text", "p_user_agent" "text", "p_app_version" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."submit_feedback"("p_content" "text", "p_page_url" "text", "p_user_agent" "text", "p_app_version" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_feedback"("p_content" "text", "p_page_url" "text", "p_user_agent" "text", "p_app_version" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."sync_module_roles"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."unit_memberships_for_name"("p_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."unit_memberships_for_name"("p_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."unit_memberships_for_name"("p_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."unit_memberships_for_name"("p_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."unit_name_at"("p_unit_id" "uuid", "p_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."unit_name_at"("p_unit_id" "uuid", "p_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."unit_name_at"("p_unit_id" "uuid", "p_date" "date") TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."assignment_changes" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."assignment_changes" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_changes" TO "service_role";



GRANT ALL ON SEQUENCE "public"."assignment_changes_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."assignment_changes_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."assignment_changes_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."bulletin_drafts" TO "anon";
GRANT ALL ON TABLE "public"."bulletin_drafts" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletin_drafts" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."bulletin_style_calls" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."bulletin_style_calls" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletin_style_calls" TO "service_role";



GRANT ALL ON TABLE "public"."bulletin_templates" TO "anon";
GRANT ALL ON TABLE "public"."bulletin_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletin_templates" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."bulletin_versions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."bulletin_versions" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletin_versions" TO "service_role";



GRANT UPDATE("pdf_path") ON TABLE "public"."bulletin_versions" TO "authenticated";



GRANT ALL ON TABLE "public"."bulletins" TO "anon";
GRANT ALL ON TABLE "public"."bulletins" TO "authenticated";
GRANT ALL ON TABLE "public"."bulletins" TO "service_role";



GRANT ALL ON TABLE "public"."candidate_absences" TO "anon";
GRANT ALL ON TABLE "public"."candidate_absences" TO "authenticated";
GRANT ALL ON TABLE "public"."candidate_absences" TO "service_role";



GRANT ALL ON TABLE "public"."church_settings" TO "anon";
GRANT ALL ON TABLE "public"."church_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."church_settings" TO "service_role";



GRANT ALL ON TABLE "public"."duty_assignments" TO "anon";
GRANT ALL ON TABLE "public"."duty_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."duty_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."duty_boards" TO "anon";
GRANT ALL ON TABLE "public"."duty_boards" TO "authenticated";
GRANT ALL ON TABLE "public"."duty_boards" TO "service_role";



GRANT ALL ON TABLE "public"."duty_dates" TO "anon";
GRANT ALL ON TABLE "public"."duty_dates" TO "authenticated";
GRANT ALL ON TABLE "public"."duty_dates" TO "service_role";



GRANT ALL ON TABLE "public"."duty_role_candidates" TO "anon";
GRANT ALL ON TABLE "public"."duty_role_candidates" TO "authenticated";
GRANT ALL ON TABLE "public"."duty_role_candidates" TO "service_role";



GRANT ALL ON TABLE "public"."duty_roles" TO "anon";
GRANT ALL ON TABLE "public"."duty_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."duty_roles" TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN,UPDATE ON TABLE "public"."feedback" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN,UPDATE ON TABLE "public"."feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."feedback" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."generation_runs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."generation_runs" TO "authenticated";
GRANT ALL ON TABLE "public"."generation_runs" TO "service_role";



GRANT UPDATE("applied_change_set") ON TABLE "public"."generation_runs" TO "authenticated";



GRANT ALL ON TABLE "public"."module_members" TO "service_role";
GRANT SELECT,INSERT,DELETE ON TABLE "public"."module_members" TO "authenticated";



GRANT ALL ON TABLE "public"."people" TO "anon";
GRANT ALL ON TABLE "public"."people" TO "authenticated";
GRANT ALL ON TABLE "public"."people" TO "service_role";



GRANT ALL ON TABLE "public"."people_private" TO "anon";
GRANT ALL ON TABLE "public"."people_private" TO "authenticated";
GRANT ALL ON TABLE "public"."people_private" TO "service_role";



GRANT ALL ON TABLE "public"."prayer_members" TO "service_role";
GRANT SELECT,INSERT ON TABLE "public"."prayer_members" TO "anon";
GRANT SELECT,INSERT ON TABLE "public"."prayer_members" TO "authenticated";



GRANT ALL ON TABLE "public"."prayer_requests" TO "service_role";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."prayer_requests" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."prayer_requests" TO "authenticated";



GRANT ALL ON TABLE "public"."prayer_rollovers" TO "service_role";



GRANT ALL ON TABLE "public"."prayer_teams" TO "service_role";
GRANT SELECT ON TABLE "public"."prayer_teams" TO "anon";
GRANT SELECT ON TABLE "public"."prayer_teams" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT SELECT("id") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT("display_name") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT("role") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT("person_id") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT("created_at") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT("updated_at") ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."roster_cron_runs" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."roster_cron_runs" TO "authenticated";
GRANT ALL ON TABLE "public"."roster_cron_runs" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_assist_calls" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_assist_calls" TO "authenticated";
GRANT ALL ON TABLE "public"."rule_assist_calls" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_documents" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."rule_documents" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_specs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE "public"."rule_specs" TO "authenticated";
GRANT ALL ON TABLE "public"."rule_specs" TO "service_role";



GRANT ALL ON TABLE "public"."sample_notes" TO "anon";
GRANT ALL ON TABLE "public"."sample_notes" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_notes" TO "service_role";



GRANT ALL ON TABLE "public"."unit_members" TO "anon";
GRANT ALL ON TABLE "public"."unit_members" TO "authenticated";
GRANT ALL ON TABLE "public"."unit_members" TO "service_role";



GRANT ALL ON TABLE "public"."unit_names" TO "anon";
GRANT ALL ON TABLE "public"."unit_names" TO "authenticated";
GRANT ALL ON TABLE "public"."unit_names" TO "service_role";



GRANT ALL ON TABLE "public"."units" TO "anon";
GRANT ALL ON TABLE "public"."units" TO "authenticated";
GRANT ALL ON TABLE "public"."units" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







