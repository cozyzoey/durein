create function public.undo_assignments(p_change_set uuid, p_saved jsonb, p_before jsonb) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_set uuid;
begin
  if not public.is_editor() and (select auth.role()) is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (
    (select (i ->> 'role_id')::uuid, (i ->> 'date')::date from jsonb_array_elements(p_saved) i
      except all select (i ->> 'role_id')::uuid, (i ->> 'date')::date from jsonb_array_elements(p_before) i)
    union all
    (select (i ->> 'role_id')::uuid, (i ->> 'date')::date from jsonb_array_elements(p_before) i
      except all select (i ->> 'role_id')::uuid, (i ->> 'date')::date from jsonb_array_elements(p_saved) i)
  ) then
    raise exception 'cells differ' using errcode = '22023';
  end if;

  lock table public.duty_assignments in share row exclusive mode;

  if exists (
    select 1
    from jsonb_array_elements(p_saved) i
    left join public.duty_assignments a on a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date
    where coalesce(a.value, '') <> btrim(coalesce(i ->> 'value', ''))
      or (a.id is not null and (
        a.unit_id is distinct from nullif(i ->> 'unit_id', '')::uuid
        or a.out_of_pool <> coalesce((i ->> 'out_of_pool')::boolean, false)
        or a.person_ids <> coalesce(array(select jsonb_array_elements_text(i -> 'person_ids'))::uuid[], '{}')
      ))
      or exists (
        select 1
        from jsonb_array_elements(p_before) b
        left join public.assignment_changes mine
          on mine.change_set_id = p_change_set
          and mine.role_id = (b ->> 'role_id')::uuid
          and mine.date = (b ->> 'date')::date
        where (b ->> 'role_id')::uuid = (i ->> 'role_id')::uuid
          and (b ->> 'date')::date = (i ->> 'date')::date
          and btrim(coalesce(b ->> 'value', '')) <>
            case when mine.id is null then btrim(coalesce(i ->> 'value', '')) else coalesce(mine.old_value, '') end
      )
      or exists (
        select 1 from public.assignment_changes later
        where later.role_id = (i ->> 'role_id')::uuid
          and later.date = (i ->> 'date')::date
          and later.change_set_id is distinct from p_change_set
          and later.id > (select max(mine.id) from public.assignment_changes mine where mine.change_set_id = p_change_set)
      )
  ) then
    return null;
  end if;

  v_set := public.set_assignments(p_before, 'revert');
  update public.duty_assignments a
    set actual_date = nullif(i ->> 'actual_date', '')::date,
      original_unit_id = nullif(i ->> 'original_unit_id', '')::uuid
    from jsonb_array_elements(p_before) i
    where a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;
  return v_set;
end;
$$;

revoke execute on function public.undo_assignments(uuid, jsonb, jsonb) from anon, public;
grant execute on function public.undo_assignments(uuid, jsonb, jsonb) to authenticated;
