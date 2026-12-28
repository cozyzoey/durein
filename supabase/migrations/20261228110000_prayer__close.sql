alter policy "prayer_teams readable" on public.prayer_teams
  using (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_members readable" on public.prayer_members
  using (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_members insert" on public.prayer_members
  with check (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_requests readable" on public.prayer_requests
  using (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_requests insert" on public.prayer_requests
  with check (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_requests update" on public.prayer_requests
  using (now() < timestamptz '2027-01-01 00:00:00+09') with check (now() < timestamptz '2027-01-01 00:00:00+09');
alter policy "prayer_requests delete" on public.prayer_requests
  using (now() < timestamptz '2027-01-01 00:00:00+09');

create or replace function public.prayer_ensure_member_week(p_week_start date, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
