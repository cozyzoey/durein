create or replace function public.set_assignments(
  p_items jsonb,
  p_source text default 'manual',
  p_reason text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_set uuid := gen_random_uuid();
  v_item jsonb;
  v_value text;
  v_role uuid;
  v_date date;
begin
  if not public.is_editor() and (select auth.role()) is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_source not in ('manual', 'swap', 'revert', 'import', 'rule', 'ai') then
    raise exception 'invalid source' using errcode = '22023';
  end if;
  perform set_config('app.change_set', v_set::text, true);
  perform set_config('app.change_source', p_source, true);
  perform set_config('app.change_reason', coalesce(p_reason, ''), true);
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_role := (v_item ->> 'role_id')::uuid;
    v_date := (v_item ->> 'date')::date;
    v_value := btrim(coalesce(v_item ->> 'value', ''));
    insert into public.duty_dates (board_id, date)
      select board_id, v_date from public.duty_roles where id = v_role
      on conflict do nothing;
    if v_value = '' then
      delete from public.duty_assignments where role_id = v_role and date = v_date;
    else
      insert into public.duty_assignments as a (
        role_id, date, value, person_ids, unit_id, original_unit_id, out_of_pool, updated_at, updated_by
      ) values (
        v_role,
        v_date,
        v_value,
        coalesce(array(select jsonb_array_elements_text(v_item -> 'person_ids'))::uuid[], '{}'),
        nullif(v_item ->> 'unit_id', '')::uuid,
        nullif(v_item ->> 'original_unit_id', '')::uuid,
        coalesce((v_item ->> 'out_of_pool')::boolean, false),
        now(),
        (select auth.uid())
      )
      on conflict (role_id, date) do update set
        value = excluded.value,
        person_ids = excluded.person_ids,
        unit_id = excluded.unit_id,
        original_unit_id = coalesce(excluded.original_unit_id, a.original_unit_id),
        out_of_pool = excluded.out_of_pool,
        updated_at = now(),
        updated_by = excluded.updated_by;
    end if;
  end loop;
  return v_set;
end;
$$;
