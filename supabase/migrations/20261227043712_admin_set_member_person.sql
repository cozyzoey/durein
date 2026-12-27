create or replace function public.admin_set_member_person(p_user_id uuid, p_person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_old public.profiles;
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
  update public.profiles
  set person_id = p_person_id, display_name = v_name, updated_at = now()
  where id = p_user_id;
  update public.assignment_changes
  set changed_by_name = v_name
  where changed_by = p_user_id
    and (changed_by_name is null or (v_old.person_id is not null and changed_by_name = v_old.display_name));
end;
$$;

revoke execute on function public.admin_set_member_person(uuid, uuid) from anon, public;
grant execute on function public.admin_set_member_person(uuid, uuid) to authenticated;
