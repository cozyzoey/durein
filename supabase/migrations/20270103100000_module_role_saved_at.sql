-- 역할을 주고 뺄 때도 화면을 읽은 뒤 바뀐 계정이면 거절할 수 있게 저장 시각을 받는다.
-- 같은 이름의 함수가 둘이면 인자 넷으로 부를 때 어느 것인지 정할 수 없어 지우고 다시 만든다.
drop function public.admin_set_module_role(uuid, text, text, boolean);

create function public.admin_set_module_role(
  p_user_id uuid,
  p_module text,
  p_role text,
  p_on boolean,
  p_saved_at timestamptz default null
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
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
revoke execute on function public.admin_set_module_role(uuid, text, text, boolean, timestamptz) from public, anon;
grant execute on function public.admin_set_module_role(uuid, text, text, boolean, timestamptz) to authenticated, service_role;
