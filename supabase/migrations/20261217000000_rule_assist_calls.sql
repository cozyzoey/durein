create table public.rule_assist_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  board_id text not null references public.duty_boards (id) on delete cascade,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
create index rule_assist_calls_user_idx on public.rule_assist_calls (user_id, created_at desc);
create index rule_assist_calls_board_idx on public.rule_assist_calls (board_id);

alter table public.rule_assist_calls enable row level security;

create policy "rule_assist_calls own read" on public.rule_assist_calls for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "rule_assist_calls editors insert" on public.rule_assist_calls for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_editor()));
revoke update, delete, truncate on public.rule_assist_calls from anon, authenticated;
