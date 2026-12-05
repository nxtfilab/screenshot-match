-- Apply once to the existing production database. Do not replay the baseline schema.
begin;

create table public.programme_settings (
  id uuid primary key default gen_random_uuid(),
  start_date date not null check (isfinite(start_date)),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.programme_settings to authenticated;
grant all on public.programme_settings to service_role;
alter table public.programme_settings enable row level security;
create policy "Authenticated users read programme settings"
  on public.programme_settings for select to authenticated using (true);
create policy "Admins insert programme settings"
  on public.programme_settings for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update programme settings"
  on public.programme_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- Exactly one programme configuration, including for direct admin inserts.
create unique index programme_settings_singleton on public.programme_settings ((true));
insert into public.programme_settings (start_date) values ('2026-11-23');

create function public.touch_programme_settings()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger programme_settings_touch before update on public.programme_settings
  for each row execute function public.touch_programme_settings();

create function public.set_programme_start_date(
  p_start_date date,
  p_shift_dates boolean default false,
  p_expected_start_date date default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_setting public.programme_settings%rowtype;
  v_delta integer;
  v_tasks integer := 0;
  v_milestones integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Only admins can update the programme start date' using errcode = '42501';
  end if;
  if p_start_date is null or not isfinite(p_start_date) then
    raise exception 'A valid programme start date is required' using errcode = '22023';
  end if;

  -- Serializes concurrent saves. Date changes and all shifts commit or roll back together.
  select * into v_setting from public.programme_settings for update;
  if not found then
    raise exception 'Programme configuration is missing' using errcode = 'P0002';
  end if;
  if p_expected_start_date is not null and p_expected_start_date <> v_setting.start_date then
    raise exception 'Programme start date changed. Refresh Settings before saving.' using errcode = '22023';
  end if;
  v_delta := p_start_date - v_setting.start_date;
  if p_shift_dates and v_delta <> 0 then
    update public.tasks set due_date = due_date + v_delta where due_date is not null;
    get diagnostics v_tasks = row_count;
    update public.milestones set target_date = target_date + v_delta where target_date is not null;
    get diagnostics v_milestones = row_count;
  end if;
  if v_delta <> 0 then
    update public.programme_settings set start_date = p_start_date
      where id = v_setting.id returning * into v_setting;
  end if;
  return jsonb_build_object('settings', to_jsonb(v_setting), 'day_difference', v_delta,
    'tasks_shifted', v_tasks, 'milestones_shifted', v_milestones);
end;
$$;
revoke all on function public.set_programme_start_date(date, boolean, date) from public, anon;
grant execute on function public.set_programme_start_date(date, boolean, date) to authenticated;
revoke all on function public.touch_programme_settings() from public, anon;
commit;