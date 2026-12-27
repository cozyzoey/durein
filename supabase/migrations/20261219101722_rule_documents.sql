create table public.rule_documents (
  id uuid primary key default gen_random_uuid(),
  board_id text not null references public.duty_boards (id) on delete cascade,
  version integer not null,
  body text not null check (length(body) <= 20000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (board_id, version)
);
create index rule_documents_created_by_idx on public.rule_documents (created_by);

alter table public.rule_documents enable row level security;
create policy "rule_documents editors read" on public.rule_documents for select to authenticated
  using ((select public.is_editor()));
create policy "rule_documents editors insert" on public.rule_documents for insert to authenticated
  with check ((select public.is_editor()));
revoke update, delete, truncate on public.rule_documents from anon, authenticated;

alter table public.generation_runs
  alter column rule_spec_id drop not null,
  add column rule_document_id uuid references public.rule_documents (id) on delete cascade,
  add column published boolean not null default false;
create index generation_runs_document_idx on public.generation_runs (rule_document_id);
