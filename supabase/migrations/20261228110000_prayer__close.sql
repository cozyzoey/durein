create function public.prayer_can_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select now() < timestamptz '2027-01-04 00:00:00+09'
    and exists (
      select 1 from public.prayer_members
      where id::text = nullif(current_setting('request.headers', true), '')::json ->> 'x-prayer-member'
    );
$$;
revoke execute on function public.prayer_can_access() from public, anon, authenticated;
grant execute on function public.prayer_can_access() to anon, authenticated;

alter policy "prayer_teams readable" on public.prayer_teams
  using ((select public.prayer_can_access()));
alter policy "prayer_members readable" on public.prayer_members
  using ((select public.prayer_can_access()));
alter policy "prayer_requests readable" on public.prayer_requests
  using ((select public.prayer_can_access()));

drop policy "prayer_members insert" on public.prayer_members;
drop policy "prayer_requests insert" on public.prayer_requests;
drop policy "prayer_requests update" on public.prayer_requests;
drop policy "prayer_requests delete" on public.prayer_requests;
revoke insert on public.prayer_members from anon, authenticated;
revoke insert, update, delete on public.prayer_requests from anon, authenticated;
revoke execute on function public.prayer_ensure_member_week(date, uuid) from anon, authenticated;
