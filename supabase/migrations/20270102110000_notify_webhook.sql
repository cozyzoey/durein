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

revoke execute on function public.notify_webhook(text, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.notify_feedback() from public, anon, authenticated, service_role;
