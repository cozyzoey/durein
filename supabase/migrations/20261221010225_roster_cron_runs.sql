create table public.roster_cron_runs (
  id uuid primary key default gen_random_uuid(),
  ran_at timestamptz not null default now(),
  run_date date not null,
  board_id text references public.duty_boards (id) on delete cascade,
  status text not null check (status in ('filled', 'nothing', 'skipped', 'failed')),
  filled integer not null default 0,
  published boolean,
  issues integer,
  message text
);
create index roster_cron_runs_ran_at_idx on public.roster_cron_runs (ran_at desc);
create index roster_cron_runs_board_idx on public.roster_cron_runs (board_id);

alter table public.roster_cron_runs enable row level security;
create policy "cron runs editors read" on public.roster_cron_runs for select to authenticated
  using ((select public.is_editor()));
revoke insert, update, delete, truncate on public.roster_cron_runs from anon, authenticated;
