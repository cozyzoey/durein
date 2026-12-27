create table public.module_members (
  module text not null check (module ~ '^[a-z]+$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role ~ '^[a-z_]+$'),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, module, role)
);
comment on table public.module_members is '[공용] 메뉴별 역할. 역할 이름은 각 메뉴의 module.ts가 정한다';
create index module_members_created_by_idx on public.module_members (created_by);

alter table public.module_members enable row level security;
revoke all on public.module_members from anon, authenticated;
grant select, insert, delete on public.module_members to authenticated;

create policy "module_members read" on public.module_members
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "module_members admin insert" on public.module_members
  for insert to authenticated with check ((select public.is_admin()));
create policy "module_members admin delete" on public.module_members
  for delete to authenticated using ((select public.is_admin()));

create function public.has_module_role(p_module text, variadic p_roles text[] default '{}')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.module_members
    where user_id = (select auth.uid())
      and module = p_module
      and (cardinality(p_roles) = 0 or role = any (p_roles))
  )
$$;
revoke execute on function public.has_module_role(text, text[]) from anon, public;
grant execute on function public.has_module_role(text, text[]) to authenticated;
