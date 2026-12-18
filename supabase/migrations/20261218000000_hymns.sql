create table public.hymns (
  no smallint primary key check (no between 1 and 645),
  title text not null,
  lyrics text not null
);

alter table public.hymns enable row level security;

create policy "hymns readable" on public.hymns for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.hymns from anon, authenticated;
