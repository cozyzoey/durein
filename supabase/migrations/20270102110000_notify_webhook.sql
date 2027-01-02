create extension if not exists pg_net with schema extensions;

create function public.notify_webhook(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'orca_notify_url';
  if coalesce(v_url, '') <> '' then
    perform net.http_post(url := v_url, body := jsonb_build_object('kind', p_kind, 'id', p_id));
  end if;
exception when others then
  raise warning '알림을 보내지 못했어요 (%)', sqlstate;
end;
$$;

create function public.notify_feedback()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_webhook('feedback', new.id);
  return null;
end;
$$;

create trigger feedback_notify
  after insert on public.feedback
  for each row execute function public.notify_feedback();

alter table public.profiles add column email_verified_at timestamptz;
comment on column public.profiles.email_verified_at is '메일의 코드나 링크로 처음 인증한 시각';
update public.profiles p set email_verified_at = u.email_confirmed_at from auth.users u where u.id = p.id;

create function public.notify_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
begin
  update public.profiles set email_verified_at = now()
  where id = new.id and email_verified_at is null
  returning role into v_role;
  if v_role = 'pending' then
    perform public.notify_webhook('signup', new.id);
  end if;
  return null;
exception when others then
  raise warning '가입 알림을 처리하지 못했어요 (%)', sqlstate;
  return null;
end;
$$;

-- 이메일 자동 확인이 켜져 있으면 코드를 요청하기만 해도 email_confirmed_at이 채워져서, 메일로 보낸 토큰을 쓴 순간을 본다.
create trigger on_auth_user_verified
  after update on auth.users
  for each row
  when (
    (old.confirmation_token <> '' and coalesce(new.confirmation_token, '') = '')
    or (old.recovery_token <> '' and coalesce(new.recovery_token, '') = '')
  )
  execute function public.notify_signup();

revoke execute on function public.notify_webhook(text, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.notify_feedback() from public, anon, authenticated, service_role;
revoke execute on function public.notify_signup() from public, anon, authenticated, service_role;
