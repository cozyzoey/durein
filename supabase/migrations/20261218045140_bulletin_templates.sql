create table public.bulletin_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index bulletin_templates_updated_by_idx on public.bulletin_templates (updated_by);

alter table public.bulletin_templates enable row level security;

create policy "templates editors" on public.bulletin_templates for all to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
