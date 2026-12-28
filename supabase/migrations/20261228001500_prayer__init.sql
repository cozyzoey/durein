create type public.prayer_position as enum ('director', 'team_leader', 'team_member');

create table public.prayer_teams (
  id uuid primary key default gen_random_uuid(),
  name varchar(50) not null unique,
  display_order integer not null default 0,
  created_at timestamptz default now()
);
comment on table public.prayer_teams is '[기도제목] 청년부 팀. SQL로만 바꾼다';

create table public.prayer_members (
  id uuid primary key default gen_random_uuid(),
  name varchar(50) not null,
  position public.prayer_position default 'team_member',
  team_id uuid references public.prayer_teams (id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
comment on table public.prayer_members is '[기도제목] 기도제목을 올리는 청년부 사람. people과 연결하지 않는다';
create index prayer_members_team_id_idx on public.prayer_members (team_id);
create index prayer_members_name_idx on public.prayer_members (name);

create table public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.prayer_members (id) on delete cascade,
  content text not null,
  display_order integer not null default 0,
  week_start date not null,
  answered_at timestamptz,
  series_id uuid not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
comment on table public.prayer_requests is '[기도제목] 주차별 기도제목. week_start는 일요일이고, 다음 주로 넘어온 글은 series_id가 같다';
create unique index prayer_requests_series_week_idx on public.prayer_requests (series_id, week_start);
create index prayer_requests_week_start_idx on public.prayer_requests (week_start);
create index prayer_requests_member_id_idx on public.prayer_requests (member_id);

create table public.prayer_rollovers (
  week_start date not null,
  member_id uuid not null references public.prayer_members (id) on delete cascade,
  created_at timestamptz default now(),
  primary key (week_start, member_id)
);
comment on table public.prayer_rollovers is '[기도제목] 지난주 글을 이번 주로 가져온 기록. prayer_ensure_member_week만 쓴다';
create index prayer_rollovers_member_id_idx on public.prayer_rollovers (member_id);

alter table public.prayer_teams enable row level security;
alter table public.prayer_members enable row level security;
alter table public.prayer_requests enable row level security;
alter table public.prayer_rollovers enable row level security;

revoke all on public.prayer_teams, public.prayer_members, public.prayer_requests, public.prayer_rollovers
  from anon, authenticated;
grant select on public.prayer_teams to anon, authenticated;
grant select, insert on public.prayer_members to anon, authenticated;
grant select, insert, update, delete on public.prayer_requests to anon, authenticated;

create policy "prayer_teams readable" on public.prayer_teams
  for select to anon, authenticated using (true);
create policy "prayer_members readable" on public.prayer_members
  for select to anon, authenticated using (true);
create policy "prayer_members insert" on public.prayer_members
  for insert to anon, authenticated with check (true);
create policy "prayer_requests readable" on public.prayer_requests
  for select to anon, authenticated using (true);
create policy "prayer_requests insert" on public.prayer_requests
  for insert to anon, authenticated with check (true);
create policy "prayer_requests update" on public.prayer_requests
  for update to anon, authenticated using (true) with check (true);
create policy "prayer_requests delete" on public.prayer_requests
  for delete to anon, authenticated using (true);

create function public.prayer_ensure_member_week(p_week_start date, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed integer;
begin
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
revoke execute on function public.prayer_ensure_member_week(date, uuid) from public, anon, authenticated;
grant execute on function public.prayer_ensure_member_week(date, uuid) to anon, authenticated;

alter publication supabase_realtime add table public.prayer_requests;
