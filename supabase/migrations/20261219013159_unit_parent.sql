alter table public.units add column parent_id uuid references public.units (id) on delete set null;
create index units_parent_id_idx on public.units (parent_id);

create or replace function public.check_unit_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.kind <> 'team' then
    raise exception '팀만 부서 아래에 둘 수 있어요' using errcode = '22023';
  end if;
  if not exists (select 1 from public.units where id = new.parent_id and kind = 'department') then
    raise exception '부서 아래에만 둘 수 있어요' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger units_check_parent
  before insert or update of parent_id, kind on public.units
  for each row execute function public.check_unit_parent();
