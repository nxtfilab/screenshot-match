# Programme configuration

The Settings and Dashboard additions use the existing authenticated session and database roles. The original authentication, baseline import, and `ops.functions.ts` are unchanged.

## Apply to the existing database

Connect the existing production project through Lovable Settings → General → External Supabase → Connect. Do not create a replacement database. Apply `docs/sql/programme-settings.sql` once using the existing database's SQL editor or connected migration tooling. This creates and seeds the settings table, grants authenticated reads and admin-only writes, and installs the atomic date-shift function. Do not replay the imported application's baseline migrations.

Until this SQL is applied, the Settings admin section and Dashboard cannot read programme configuration and will show the application's existing page error state; no hardcoded fallback masks a missing table.

## Behaviour

- Default start: 23 November 2026.
- Admins can save a date on Settings; other authenticated users can read it on Dashboard.
- The unchecked option leaves task and milestone dates unchanged.
- The checked option shifts every non-null task `due_date` and milestone `target_date` by the calendar-day difference in one transaction. Other date fields, baseline records, and authentication are not modified.
- Concurrent saves are serialized; a stale expected start date is rejected instead of shifting twice.
- Dashboard end date is the configured start plus 90 calendar days. This explicitly uses the requested 90-day option instead of the old fixed 23 February 2027 end date. Remaining working days retain the existing inclusive Monday–Friday calculation and Asia/Dubai date boundary.

## Live verification still required

Sign in as an existing admin, save a changed date with the checkbox unchecked, and confirm Dashboard reads it back. Repeat with the checkbox checked and inspect existing task and milestone dates. Sign in as a non-admin and confirm the controls are absent and unauthorized writes are denied. Live verification requires the existing backend connection and usable existing accounts.