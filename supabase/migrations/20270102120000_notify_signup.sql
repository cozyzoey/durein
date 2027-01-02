create function public.notify_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_webhook('signup', new.id);
  return null;
end;
$$;

-- 카카오가 이메일을 주지 않은 계정은 가입이 끝나도 email_confirmed_at이 비어 있다.
create trigger on_auth_user_created_notify
  after insert on auth.users
  for each row
  when (new.email_confirmed_at is not null or new.email is null)
  execute function public.notify_signup();

create trigger on_auth_user_confirmed_notify
  after update on auth.users
  for each row
  when (old.email is not null and old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.notify_signup();

revoke execute on function public.notify_signup() from public, anon, authenticated, service_role;
