create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('pending', 'editor', 'admin');

create table public.people (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  title text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index people_name_idx on public.people (name);

create table public.people_private (
  person_id uuid primary key references public.people (id) on delete cascade,
  phone text,
  note text
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role public.app_role not null default 'pending',
  person_id uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_person_id_idx on public.profiles (person_id);

create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('editor', 'admin')
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  )
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.claim_first_admin()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtext('claim_first_admin'));
  if exists (select 1 from public.profiles where role = 'admin') then
    return false;
  end if;
  update public.profiles set role = 'admin', updated_at = now()
  where id = (select auth.uid());
  return found;
end;
$$;

create or replace function public.has_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where role = 'admin')
$$;

create or replace function public.admin_list_members()
returns table (
  id uuid,
  email text,
  display_name text,
  role public.app_role,
  person_id uuid,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.role, p.person_id, p.created_at, u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at;
end;
$$;

create or replace function public.admin_set_member_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) and p_role <> 'admin' then
    raise exception '자기 자신의 관리자 권한은 내릴 수 없어요' using errcode = '22023';
  end if;
  update public.profiles set role = p_role, updated_at = now() where id = p_user_id;
end;
$$;

create table public.units (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('team', 'department', 'group')),
  active_from date,
  active_to date,
  merged_into uuid references public.units (id) on delete set null,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index units_merged_into_idx on public.units (merged_into);

create table public.unit_names (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  name text not null,
  valid_from date not null default '1900-01-01',
  unique (unit_id, valid_from)
);

create table public.unit_members (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  valid_from date not null default '1900-01-01',
  valid_to date,
  is_leader boolean not null default false,
  check (valid_to is null or valid_to >= valid_from)
);
create index unit_members_unit_idx on public.unit_members (unit_id);
create index unit_members_person_idx on public.unit_members (person_id);

create or replace function public.unit_name_at(p_unit_id uuid, p_date date)
returns text
language sql
stable
set search_path = ''
as $$
  select name from public.unit_names
  where unit_id = p_unit_id and valid_from <= coalesce(p_date, current_date)
  order by valid_from desc
  limit 1
$$;

create table public.duty_boards (
  id text primary key,
  name text not null,
  sort integer not null default 0
);

create table public.duty_roles (
  id uuid primary key default gen_random_uuid(),
  board_id text not null references public.duty_boards (id) on delete cascade,
  name text not null,
  group_name text not null default '',
  day_offset integer not null default 0,
  bulletin_week_offset integer not null default 0,
  scheduled boolean not null default true,
  sort integer not null default 0,
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now()
);
create index duty_roles_board_idx on public.duty_roles (board_id, sort);

create table public.duty_role_candidates (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.duty_roles (id) on delete cascade,
  person_id uuid references public.people (id) on delete cascade,
  unit_id uuid references public.units (id) on delete cascade,
  label text,
  position integer not null default 0,
  is_primary boolean not null default false,
  valid_from date not null default '1900-01-01',
  valid_to date,
  check (num_nonnulls(person_id, unit_id, label) = 1)
);
create index duty_role_candidates_role_idx on public.duty_role_candidates (role_id);
create index duty_role_candidates_person_idx on public.duty_role_candidates (person_id);
create index duty_role_candidates_unit_idx on public.duty_role_candidates (unit_id);

create table public.candidate_absences (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.duty_role_candidates (id) on delete cascade,
  date_from date not null,
  date_to date not null,
  note text,
  check (date_to >= date_from)
);
create index candidate_absences_candidate_idx on public.candidate_absences (candidate_id);

create table public.duty_dates (
  board_id text not null references public.duty_boards (id) on delete cascade,
  date date not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  label text,
  skip boolean not null default false,
  published_at timestamptz,
  primary key (board_id, date)
);

create table public.duty_assignments (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.duty_roles (id) on delete cascade,
  date date not null,
  value text not null check (length(btrim(value)) > 0),
  person_ids uuid[] not null default '{}',
  unit_id uuid references public.units (id) on delete set null,
  original_unit_id uuid references public.units (id) on delete set null,
  actual_date date,
  out_of_pool boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (role_id, date)
);
create index duty_assignments_date_idx on public.duty_assignments (date);
create index duty_assignments_unit_idx on public.duty_assignments (unit_id);
create index duty_assignments_original_unit_idx on public.duty_assignments (original_unit_id);
create index duty_assignments_updated_by_idx on public.duty_assignments (updated_by);

create table public.assignment_changes (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  board_id text not null,
  role_id uuid,
  role_name text not null,
  date date not null,
  op text not null check (op in ('insert', 'update', 'delete')),
  old_value text,
  new_value text,
  source text not null default 'manual',
  change_set_id uuid,
  reason text,
  changed_by uuid,
  changed_by_name text,
  was_published boolean not null default false
);
create index assignment_changes_board_idx on public.assignment_changes (board_id, changed_at desc);
create index assignment_changes_cell_idx on public.assignment_changes (role_id, date);
create index assignment_changes_set_idx on public.assignment_changes (change_set_id);

create or replace function public.log_assignment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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

create trigger duty_assignments_log
  after insert or update or delete on public.duty_assignments
  for each row execute function public.log_assignment_change();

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
  if not public.is_editor() then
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

create or replace function public.revert_assignment_change(p_change_id bigint)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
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

create or replace function public.set_duty_dates_status(p_board_id text, p_dates date[], p_status text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_editor() then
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

create table public.bulletins (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  issue text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  current_version_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index bulletins_created_by_idx on public.bulletins (created_by);

create table public.bulletin_drafts (
  bulletin_id uuid primary key references public.bulletins (id) on delete cascade,
  doc jsonb not null,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index bulletin_drafts_updated_by_idx on public.bulletin_drafts (updated_by);

create table public.bulletin_versions (
  id uuid primary key default gen_random_uuid(),
  bulletin_id uuid not null references public.bulletins (id) on delete cascade,
  version_no integer not null,
  doc jsonb not null,
  pdf_path text,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users (id) on delete set null,
  published_by_name text,
  unique (bulletin_id, version_no)
);
create index bulletin_versions_published_by_idx on public.bulletin_versions (published_by);

alter table public.bulletins
  add constraint bulletins_current_version_fk
  foreign key (current_version_id) references public.bulletin_versions (id) on delete set null;
create index bulletins_current_version_idx on public.bulletins (current_version_id);

create or replace function public.save_bulletin_draft(p_bulletin_id uuid, p_doc jsonb, p_base_revision integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_revision integer;
begin
  if not public.is_editor() then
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
  if not public.is_editor() then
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

create table public.church_settings (
  key text not null,
  valid_from date not null default '1900-01-01',
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (key, valid_from)
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  content text not null check (length(content) between 1 and 4000),
  page_url text,
  user_agent text,
  app_version text,
  user_id uuid references auth.users (id) on delete set null,
  ip_hash text,
  status text not null default 'new' check (status in ('new', 'reviewing', 'planned', 'done', 'hold')),
  tags text[] not null default '{}',
  admin_note text,
  created_at timestamptz not null default now()
);
create index feedback_created_idx on public.feedback (created_at desc);
create index feedback_ip_idx on public.feedback (ip_hash, created_at desc);
create index feedback_user_idx on public.feedback (user_id);

create or replace function public.submit_feedback(
  p_content text,
  p_page_url text default null,
  p_user_agent text default null,
  p_app_version text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

create table public.rule_specs (
  id uuid primary key default gen_random_uuid(),
  board_id text not null references public.duty_boards (id) on delete cascade,
  name text not null,
  version integer not null,
  spec jsonb not null,
  spec_version integer not null default 1,
  engine_version text not null,
  valid_from date,
  prompt text,
  ai_summary text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (board_id, name, version)
);
create index rule_specs_created_by_idx on public.rule_specs (created_by);

create table public.generation_runs (
  id uuid primary key default gen_random_uuid(),
  rule_spec_id uuid not null references public.rule_specs (id) on delete cascade,
  board_id text not null references public.duty_boards (id) on delete cascade,
  range_from date not null,
  range_to date not null,
  roster jsonb not null,
  calendar jsonb not null,
  carry_in jsonb not null,
  seed text not null,
  engine_version text not null,
  result jsonb not null,
  warnings jsonb not null default '[]',
  applied_change_set uuid,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index generation_runs_spec_idx on public.generation_runs (rule_spec_id);
create index generation_runs_board_idx on public.generation_runs (board_id);
create index generation_runs_created_by_idx on public.generation_runs (created_by);

alter table public.people enable row level security;
alter table public.people_private enable row level security;
alter table public.profiles enable row level security;
alter table public.units enable row level security;
alter table public.unit_names enable row level security;
alter table public.unit_members enable row level security;
alter table public.duty_boards enable row level security;
alter table public.duty_roles enable row level security;
alter table public.duty_role_candidates enable row level security;
alter table public.candidate_absences enable row level security;
alter table public.duty_dates enable row level security;
alter table public.duty_assignments enable row level security;
alter table public.assignment_changes enable row level security;
alter table public.bulletins enable row level security;
alter table public.bulletin_drafts enable row level security;
alter table public.bulletin_versions enable row level security;
alter table public.church_settings enable row level security;
alter table public.feedback enable row level security;
alter table public.rule_specs enable row level security;
alter table public.generation_runs enable row level security;

create policy "people readable" on public.people for select to anon, authenticated using (true);
create policy "people editable" on public.people for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "people_private editors" on public.people_private for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "profiles self or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated, anon;
grant update (display_name, updated_at) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated, anon;

create policy "units readable" on public.units for select to anon, authenticated using (true);
create policy "units editable" on public.units for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "unit_names readable" on public.unit_names for select to anon, authenticated using (true);
create policy "unit_names editable" on public.unit_names for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "unit_members editors" on public.unit_members for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "duty_boards readable" on public.duty_boards for select to anon, authenticated using (true);
create policy "duty_boards editable" on public.duty_boards for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "duty_roles readable" on public.duty_roles for select to anon, authenticated using (true);
create policy "duty_roles editable" on public.duty_roles for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "candidates editors" on public.duty_role_candidates for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "absences editors" on public.candidate_absences for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "duty_dates readable" on public.duty_dates for select to anon, authenticated using (true);
create policy "duty_dates editable" on public.duty_dates for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "assignments readable when published" on public.duty_assignments for select to anon, authenticated
  using (
    (select public.is_editor())
    or exists (
      select 1 from public.duty_dates d
      join public.duty_roles r on r.board_id = d.board_id
      where r.id = duty_assignments.role_id and d.date = duty_assignments.date and d.status = 'published'
    )
  );
create policy "assignments insert" on public.duty_assignments for insert to authenticated
  with check ((select public.is_editor()));
create policy "assignments update" on public.duty_assignments for update to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "assignments delete" on public.duty_assignments for delete to authenticated
  using ((select public.is_editor()));

create policy "changes readable" on public.assignment_changes for select to anon, authenticated
  using (was_published or (select public.is_editor()));
revoke insert, update, delete, truncate on public.assignment_changes from anon, authenticated;

create policy "bulletins readable" on public.bulletins for select to anon, authenticated
  using (status = 'published' or (select public.is_editor()));
create policy "bulletins insert" on public.bulletins for insert to authenticated
  with check ((select public.is_editor()));
create policy "bulletins update" on public.bulletins for update to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "bulletins delete" on public.bulletins for delete to authenticated
  using ((select public.is_admin()));

create policy "drafts editors" on public.bulletin_drafts for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "versions readable" on public.bulletin_versions for select to anon, authenticated using (true);
create policy "versions insert" on public.bulletin_versions for insert to authenticated
  with check ((select public.is_editor()));
create policy "versions pdf update" on public.bulletin_versions for update to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
revoke update, delete, truncate on public.bulletin_versions from anon, authenticated;
grant update (pdf_path) on public.bulletin_versions to authenticated;

create policy "settings readable" on public.church_settings for select to anon, authenticated using (true);
create policy "settings editable" on public.church_settings for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));

create policy "feedback admin read" on public.feedback for select to authenticated
  using ((select public.is_admin()));
create policy "feedback admin update" on public.feedback for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, delete, truncate on public.feedback from anon, authenticated;

create policy "rule_specs editors read" on public.rule_specs for select to authenticated
  using ((select public.is_editor()));
create policy "rule_specs editors insert" on public.rule_specs for insert to authenticated
  with check ((select public.is_editor()));
revoke update, delete, truncate on public.rule_specs from anon, authenticated;

create policy "runs editors read" on public.generation_runs for select to authenticated
  using ((select public.is_editor()));
create policy "runs editors insert" on public.generation_runs for insert to authenticated
  with check ((select public.is_editor()));
create policy "runs editors update" on public.generation_runs for update to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
revoke update, delete, truncate on public.generation_runs from anon, authenticated;
grant update (applied_change_set) on public.generation_runs to authenticated;

revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.log_assignment_change() from anon, authenticated, public;
revoke execute on function public.admin_list_members() from anon, public;
revoke execute on function public.admin_set_member_role(uuid, public.app_role) from anon, public;
revoke execute on function public.claim_first_admin() from anon, public;
revoke execute on function public.set_assignments(jsonb, text, text) from anon, public;
revoke execute on function public.revert_assignment_change(bigint) from anon, public;
revoke execute on function public.set_duty_dates_status(text, date[], text) from anon, public;
revoke execute on function public.save_bulletin_draft(uuid, jsonb, integer) from anon, public;
revoke execute on function public.publish_bulletin(uuid) from anon, public;
grant execute on function public.submit_feedback(text, text, text, text) to anon, authenticated;

insert into storage.buckets (id, name, public)
values ('bulletin-pdfs', 'bulletin-pdfs', true)
on conflict (id) do nothing;

create policy "bulletin pdfs editors insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'bulletin-pdfs' and (select public.is_editor()));
create policy "bulletin pdfs editors update" on storage.objects for update to authenticated
  using (bucket_id = 'bulletin-pdfs' and (select public.is_editor()))
  with check (bucket_id = 'bulletin-pdfs' and (select public.is_editor()));

insert into public.duty_boards (id, name, sort) values
  ('serving', '섬김표', 1),
  ('volunteer', '봉사표', 2);
