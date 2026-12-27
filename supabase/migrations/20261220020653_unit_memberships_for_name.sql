create or replace function public.unit_memberships_for_name(p_name text)
returns table (unit_id uuid, valid_from date, valid_to date)
language sql
stable
security definer
set search_path = ''
as $$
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

revoke execute on function public.unit_memberships_for_name(text) from public;
grant execute on function public.unit_memberships_for_name(text) to anon, authenticated;
