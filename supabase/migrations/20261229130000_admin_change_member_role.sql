create function public.admin_change_member_role(
  p_user_id uuid,
  p_from public.app_role,
  p_to public.app_role,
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

revoke execute on function public.admin_change_member_role(uuid, public.app_role, public.app_role, timestamptz) from anon, public;
grant execute on function public.admin_change_member_role(uuid, public.app_role, public.app_role, timestamptz) to authenticated;

create or replace function public.admin_set_member_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
