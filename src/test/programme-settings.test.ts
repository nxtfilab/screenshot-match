// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const ADMIN = '00000000-0000-0000-0000-000000000001';
const MEMBER = '00000000-0000-0000-0000-000000000002';
let db: PGlite;
const settings = async () => (await db.query<{ start_date: string }>(
  'select start_date::text from public.programme_settings',
)).rows;
const taskDates = async () => (await db.query<{ due_date: string | null }>(
  'select due_date::text from public.tasks order by id',
)).rows;
async function signIn(id: string) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  await db.exec('set role authenticated');
}
async function save(date: string, shift: boolean, expected = '2026-11-23') {
  return db.query<{ result: { day_difference: number; tasks_shifted: number; milestones_shifted: number } }>(
    'select public.set_programme_start_date($1::date, $2, $3::date) as result', [date, shift, expected],
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    grant usage on schema public, auth to authenticated, anon;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create type public.app_role as enum ('admin', 'manager', 'member', 'viewer');
    create table public.user_roles (user_id uuid, role public.app_role);
    insert into public.user_roles values ('${ADMIN}', 'admin'), ('${MEMBER}', 'member');
    create function public.has_role(lookup_user_id uuid, lookup_role public.app_role)
    returns boolean language sql stable security definer set search_path = public as $$
      select exists(select 1 from public.user_roles where user_id = lookup_user_id and role = lookup_role)
    $$;
    create table public.tasks(id integer primary key, due_date date);
    create table public.milestones(id integer primary key, target_date date check(target_date <= '2027-03-31'));
    grant select on public.tasks, public.milestones to authenticated;
  `);
  await db.exec(readFileSync(new URL('../../docs/sql/programme-settings.sql', import.meta.url), 'utf8'));
});
beforeEach(async () => {
  await db.exec('reset role');
  await db.exec(`
    update public.programme_settings set start_date = '2026-11-23';
    truncate public.tasks, public.milestones;
    insert into public.tasks values (1, '2026-12-01'), (2, null);
    insert into public.milestones values (1, '2026-12-15'), (2, null);
  `);
  await signIn(ADMIN);
});
afterAll(async () => { await db?.close(); });

describe('programme settings database rules', () => {
  it('seeds the requested default date', async () => {
    expect(await settings()).toEqual([{ start_date: '2026-11-23' }]);
  });
  it('allows every authenticated account to read settings', async () => {
    await signIn(MEMBER);
    expect(await settings()).toEqual([{ start_date: '2026-11-23' }]);
  });
  it('denies anonymous reads and function execution', async () => {
    await db.exec('reset role; set role anon');
    await expect(settings()).rejects.toMatchObject({ code: '42501' });
    await expect(save('2026-12-04', true)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects a non-admin save or insert and filters direct updates', async () => {
    await signIn(MEMBER);
    await expect(save('2026-12-04', true)).rejects.toMatchObject({ code: '42501' });
    await expect(db.exec("insert into public.programme_settings(start_date) values ('2026-12-04')"))
      .rejects.toMatchObject({ code: '42501' });
    const update = await db.query("update public.programme_settings set start_date = '2026-12-04' returning id");
    expect(update.rows).toEqual([]);
    expect(await settings()).toEqual([{ start_date: '2026-11-23' }]);
  });
  it('allows only a single programme row, including for an admin', async () => {
    await expect(db.exec("insert into public.programme_settings(start_date) values ('2026-12-04')"))
      .rejects.toMatchObject({ code: '23505' });
  });
  it('saves an admin date without shifting dates when unchecked', async () => {
    const result = await save('2026-12-04', false);
    expect(result.rows[0]?.result).toMatchObject({ day_difference: 11, tasks_shifted: 0, milestones_shifted: 0 });
    expect(await settings()).toEqual([{ start_date: '2026-12-04' }]);
    expect(await taskDates()).toEqual([{ due_date: '2026-12-01' }, { due_date: null }]);
  });
  it('shifts all non-null task and milestone dates by the start-date difference', async () => {
    const result = await save('2026-12-04', true);
    expect(result.rows[0]?.result).toMatchObject({ day_difference: 11, tasks_shifted: 1, milestones_shifted: 1 });
    expect(await taskDates()).toEqual([{ due_date: '2026-12-12' }, { due_date: null }]);
    expect((await db.query('select target_date::text from public.milestones order by id')).rows)
      .toEqual([{ target_date: '2026-12-26' }, { target_date: null }]);
    await save('2026-11-23', true, '2026-12-04');
    expect(await taskDates()).toEqual([{ due_date: '2026-12-01' }, { due_date: null }]);
  });
  it('does not compound shifts for unchanged dates or stale saves', async () => {
    await save('2026-12-04', true);
    await expect(save('2026-12-05', true)).rejects.toMatchObject({ code: '22023' });
    const result = await save('2026-12-04', true, '2026-12-04');
    expect(result.rows[0]?.result).toMatchObject({ day_difference: 0, tasks_shifted: 0, milestones_shifted: 0 });
    expect(await taskDates()).toEqual([{ due_date: '2026-12-12' }, { due_date: null }]);
  });
  it('rolls back settings and every task shift if a milestone update fails', async () => {
    await expect(save('2028-01-01', true)).rejects.toMatchObject({ code: '23514' });
    expect(await settings()).toEqual([{ start_date: '2026-11-23' }]);
    expect(await taskDates()).toEqual([{ due_date: '2026-12-01' }, { due_date: null }]);
  });
});