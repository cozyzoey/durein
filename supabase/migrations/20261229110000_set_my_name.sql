create or replace function public.set_my_name(p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := left(btrim(p_name), 40);
  v_people uuid[];
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(v_name, '') = '' then
    raise exception '이름이 비어 있어요' using errcode = '22023';
  end if;
  select array_agg(id) into v_people
  from public.people
  where active and replace(name, ' ', '') = replace(v_name, ' ', '');
  if cardinality(v_people) <> 1
    or exists (select 1 from public.profiles where person_id = v_people[1] and id <> v_uid) then
    v_people := null;
  end if;
  update public.profiles
  set display_name = v_name, person_id = coalesce(person_id, v_people[1]), updated_at = now()
  where id = v_uid;
end;
$$;

revoke execute on function public.set_my_name(text) from anon, public;
grant execute on function public.set_my_name(text) to authenticated;
