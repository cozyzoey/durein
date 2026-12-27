create table public.sample_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  body text not null default '',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.sample_notes is '[예제 메모] 새 메뉴의 본보기';
create index sample_notes_created_by_idx on public.sample_notes (created_by);

alter table public.sample_notes enable row level security;

create policy "sample_notes read" on public.sample_notes
  for select to authenticated using (
    (select public.has_module_role('sample', 'manager'))
    or (created_by = (select auth.uid()) and (select public.has_module_role('sample')))
  );
create policy "sample_notes insert" on public.sample_notes
  for insert to authenticated with check (
    created_by = (select auth.uid()) and (select public.has_module_role('sample'))
  );
create policy "sample_notes manager delete" on public.sample_notes
  for delete to authenticated using ((select public.has_module_role('sample', 'manager')));
