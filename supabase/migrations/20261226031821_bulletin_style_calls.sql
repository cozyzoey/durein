create table public.bulletin_style_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index bulletin_style_calls_user_idx on public.bulletin_style_calls (user_id, created_at desc);

alter table public.bulletin_style_calls enable row level security;

create policy "bulletin_style_calls own read" on public.bulletin_style_calls for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "bulletin_style_calls editors insert" on public.bulletin_style_calls for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_editor()));
revoke update, delete, truncate on public.bulletin_style_calls from anon, authenticated;
