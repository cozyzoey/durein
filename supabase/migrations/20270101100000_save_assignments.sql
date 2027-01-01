create function public.save_assignments(
  p_items jsonb,
  p_source text default 'manual',
  p_undo uuid default null,
  p_expected jsonb default null
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_set uuid;
begin
  if not public.is_editor() and (select auth.role()) is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  lock table public.duty_assignments in share row exclusive mode;

  select jsonb_agg(
      coalesce(to_jsonb(a), jsonb_build_object('role_id', i ->> 'role_id', 'date', i ->> 'date', 'value', ''))
      order by n
    ) into v_before
    from jsonb_array_elements(p_items) with ordinality as items (i, n)
    left join public.duty_assignments a on a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;

  if p_undo is not null and (
    v_before is distinct from p_expected
    or exists (
      select 1
      from jsonb_array_elements(p_items) i
      join public.assignment_changes later
        on later.role_id = (i ->> 'role_id')::uuid and later.date = (i ->> 'date')::date
      where later.change_set_id is distinct from p_undo
        and later.id > (select max(mine.id) from public.assignment_changes mine where mine.change_set_id = p_undo)
    )
  ) then
    return null;
  end if;

  v_set := public.set_assignments(p_items, p_source);

  if p_undo is not null then
    update public.duty_assignments a
      set actual_date = nullif(i ->> 'actual_date', '')::date,
        original_unit_id = nullif(i ->> 'original_unit_id', '')::uuid
      from jsonb_array_elements(p_items) i
      where a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;
  end if;

  select jsonb_agg(
      coalesce(to_jsonb(a), jsonb_build_object('role_id', i ->> 'role_id', 'date', i ->> 'date', 'value', ''))
      order by n
    ) into v_after
    from jsonb_array_elements(p_items) with ordinality as items (i, n)
    left join public.duty_assignments a on a.role_id = (i ->> 'role_id')::uuid and a.date = (i ->> 'date')::date;

  return jsonb_build_object('change_set', v_set, 'before', v_before, 'after', v_after);
end;
$$;

revoke execute on function public.save_assignments(jsonb, text, uuid, jsonb) from anon, public;
grant execute on function public.save_assignments(jsonb, text, uuid, jsonb) to authenticated;
