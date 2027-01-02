-- 같은 트랜잭션에서는 새 값을 쓸 수 없어 아래에서는 role::text로 비교한다.
alter type public.app_role add value 'reader' before 'editor';
alter type public.app_role add value 'rejected';

alter table public.profiles
  add column rejected_person_id uuid references public.people (id) on delete set null,
  add column rejected_person_peers uuid[] not null default '{}';
create index profiles_rejected_person_id_idx on public.profiles (rejected_person_id);
comment on column public.profiles.rejected_person_id is '거절할 때 푼 교인. 거절을 되돌리면 다시 연결한다';
comment on column public.profiles.rejected_person_peers is '거절하기 전부터 그 교인에 함께 연결돼 있던 계정. 되돌릴 때 새로 연결된 계정과 구분한다';

create function public.is_rejected()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role::text = 'rejected'
  )
$$;
revoke execute on function public.is_rejected() from public, anon;
grant execute on function public.is_rejected() to authenticated, service_role;

create function public.move_rejected_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
revoke execute on function public.move_rejected_person() from public, anon, authenticated, service_role;

create trigger profiles_move_rejected_person
  before update of role on public.profiles
  for each row
  when ((old.role::text = 'rejected') <> (new.role::text = 'rejected'))
  execute function public.move_rejected_person();

create or replace function public.set_my_name(p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

drop function public.admin_list_members();
create function public.admin_list_members()
returns table (
  id uuid,
  email text,
  display_name text,
  role public.app_role,
  person_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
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
    select p.id, u.email::text, p.display_name, p.role, p.person_id, p.created_at, p.updated_at, u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at, p.id;
end;
$$;
revoke execute on function public.admin_list_members() from public, anon;
grant execute on function public.admin_list_members() to authenticated, service_role;

drop function public.admin_set_member_person(uuid, uuid);
create function public.admin_set_member_person(p_user_id uuid, p_person_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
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
revoke execute on function public.admin_set_member_person(uuid, uuid) from public, anon;
grant execute on function public.admin_set_member_person(uuid, uuid) to authenticated, service_role;

create or replace function public.has_module_role(p_module text, variadic p_roles text[] default '{}'::text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.module_members
    where user_id = (select auth.uid())
      and module = p_module
      and (cardinality(p_roles) = 0 or role = any (p_roles))
  ) and not public.is_rejected()
$$;

-- 본인 이름은 updated_at도 함께 바꾸는 set_my_name으로만 고친다. 관리자 저장이 updated_at으로 그사이 바뀌었는지 확인한다.
revoke update (display_name, updated_at) on public.profiles from authenticated;
drop policy "profiles self update" on public.profiles;

-- 되돌리기에 쓰는 rejected_ 칸에는 다른 계정의 정보가 있어 앱에서 읽지 못하게 한다.
revoke select on public.profiles from anon, authenticated;
grant select (id, display_name, role, person_id, created_at, updated_at) on public.profiles to authenticated;

alter policy "module_members read" on public.module_members
  using ((user_id = (select auth.uid()) and not (select public.is_rejected())) or (select public.is_admin()));
alter policy "bulletin_style_calls own read" on public.bulletin_style_calls
  using ((user_id = (select auth.uid()) and not (select public.is_rejected())) or (select public.is_admin()));
alter policy "rule_assist_calls own read" on public.rule_assist_calls
  using ((user_id = (select auth.uid()) and not (select public.is_rejected())) or (select public.is_admin()));
