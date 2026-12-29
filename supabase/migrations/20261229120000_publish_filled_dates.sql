create function public.publish_filled_dates(p_board_id text, p_dates date[], p_from date, p_to date)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  v_filled date[];
  v_published integer;
begin
  if not public.is_editor() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select array_agg(distinct locked.date) into v_filled
  from (
    select a.date
    from public.duty_assignments a
    join public.duty_roles r on r.id = a.role_id
    where r.board_id = p_board_id
      and r.scheduled
      and (
        p_from between coalesce(r.valid_from, '-infinity') and coalesce(r.valid_to, 'infinity')
        or p_to between coalesce(r.valid_from, '-infinity') and coalesce(r.valid_to, 'infinity')
        or r.valid_from >= p_from
      )
      and a.date = any (p_dates)
    for share of a, r
  ) as locked;

  insert into public.duty_dates as d (board_id, date, status, published_at)
    select p_board_id, filled, 'published', now()
    from unnest(v_filled) as filled
    order by filled
  on conflict (board_id, date) do update set
    status = excluded.status,
    published_at = excluded.published_at
  where d.status = 'draft' and not d.skip;

  get diagnostics v_published = row_count;
  if v_published <> (select count(distinct asked) from unnest(p_dates) as asked) then
    raise exception 'duty dates changed' using errcode = 'PT409';
  end if;
  return now();
end;
$$;

revoke execute on function public.publish_filled_dates(text, date[], date, date) from anon, public;
grant execute on function public.publish_filled_dates(text, date[], date, date) to authenticated;
