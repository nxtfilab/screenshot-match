# Netlify deployment

This guide applies to the supplied `nxtfi-operations-hub-main-4.zip`, not this workspace's starter app. The uploaded application source, authentication flow, server functions, and database schema were not modified.

## Build settings

1. Use the uploaded application's repository as the Netlify source, with its `package.json` at the base directory.
2. Set the build command to **`bun run build`**.
3. Set the publish directory to **`dist`**.
4. Set **`NITRO_PRESET=netlify`** in the build environment. The existing configuration supports this outside Lovable. Without it, a local build can default to Cloudflare, which is not a Netlify deployment artifact.
5. Use the committed `bun.lock`. Install development dependencies as well as production dependencies so Vite and Nitro are available.

The verified Netlify build emits static files in `dist` and server functions in `.netlify/functions-internal`. Deploy through Netlify's repository build so both are included; uploading only `dist` as a static site omits authentication-dependent server actions and the cron handler. Do not copy Cloudflare's `dist/server/wrangler.json` into a Netlify deployment.

## Environment variables

In Netlify, open **Project configuration → Environment variables → Add a variable**. Supply existing provider values securely there, not in source files or chat.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Build | Existing backend's browser-facing URL; intentionally public. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Build | Existing backend's publishable key; intentionally public. Never use a privileged key here. |
| `SUPABASE_URL` | Functions/runtime | Existing backend URL used by server-side requests. |
| `SUPABASE_PUBLISHABLE_KEY` | Functions/runtime | Existing backend's publishable key used with authenticated user requests. |
| `LOVABLE_CRON_SECRET` | Functions/runtime; secret | Bearer token required by the manual reminder endpoint. |
| `SUPABASE_SERVICE_ROLE_KEY` | Functions/runtime only; secret | Required by the uploaded cron handler's privileged client. Without it, authorized requests fail with a server configuration error. |
| `NITRO_PRESET` | Build | Set to `netlify` to select the deployment target. |

**Warning: `SUPABASE_SERVICE_ROLE_KEY` must NOT be added as a `VITE_` variable.** Never create `VITE_SUPABASE_SERVICE_ROLE_KEY`, put a service-role key in either publishable-key variable, or inline it in a build configuration. Every `VITE_` value can become public in the browser bundle. Keep the service-role key, cron token, and email key restricted to server functions/runtime.

The existing email implementation also reads these values:

| Variable | Scope | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Functions/runtime only; secret | Enables delivery through the existing Resend account. |
| `MAIL_FROM` | Functions/runtime | Verified sender address, required for email delivery. |
| `APP_URL` | Functions/runtime | Final HTTPS application origin for notification links. |
| `LOVABLE_CRON_SECRET_PREVIOUS` | Functions/runtime only; optional secret | Optional previous token accepted during cron-secret rotation. |

See `docs/email-setup.md` for the existing email setup. Without the email key and sender, the source logs redacted email payloads and marks notifications as emailed; successful writes alone do not prove email delivery. No migration database URL is needed for normal deployment, and no database migrations should be run for this handoff.

Redeploy after changing browser build variables. Ensure server variables are available to Netlify functions for every deployment context that should work.

## Manual daily-reminder trigger

Exact method and path:

```http
POST /api/cron/daily-reminders
Authorization: Bearer <LOVABLE_CRON_SECRET>
```

The full URL is the Netlify deployment's HTTPS origin followed by **`/api/cron/daily-reminders`**. The concrete hostname is unknown until the site is created; no live Netlify hostname was supplied.

Run this from a trusted terminal with `APP_ORIGIN` and `LOVABLE_CRON_SECRET` already configured locally; it sends no request body:

```bash
curl --fail-with-body --request POST \
  "${APP_ORIGIN%/}/api/cron/daily-reminders" \
  --header "Authorization: Bearer ${LOVABLE_CRON_SECRET}"
```

Never place the token in a URL, browser-side JavaScript, screenshots, or shared logs. The bearer token is the cron secret, not a user's access token or a publishable key.

- Missing or incorrect bearer token: `401`, when the current secret is configured.
- Missing current cron secret: `500`.
- Successful authenticated reminder run: `200` with `{ "ok": true, "result": ... }`.
- Missing privileged database configuration or failed reminder RPC: `500`.

The supplied source documents an existing database schedule at 08:00 Dubai time (04:00 UTC). Preserve that schedule; do not add a duplicate Netlify schedule. The database schedule's live state was not checked here. The manual trigger can cause production notifications, so it was not executed during artifact verification.

## Deployment verification still required

1. Deploy on Netlify with the settings above and confirm server functions are deployed, not only static files.
2. In the existing authentication provider, allow the final Netlify origin and the application's existing password-reset redirect URL. Preserve the authentication implementation and existing production URLs during cutover.
3. Complete user two-account browser verification: sign in with each account, confirm expected access, confirm one account cannot access the other's private data, and verify a representative create/read/update/delete action.
4. From a trusted terminal, verify unauthorized cron requests are rejected, then deliberately run one authorized request and check its returned counts. Avoid duplicate production reminder runs.
5. If email is configured, verify delivery to a controlled recipient.

## Evidence and limits

- `bun run build` passed with exit code 0 for the unchanged uploaded source.
- A separate clean-environment build with `NITRO_PRESET=netlify` also passed with exit code 0 and generated `.netlify/functions-internal`.
- Both existing test files passed: 9 tests total.
- Literal-secret scan checked 104 source files, 67 Netlify client-output files, and 121 Netlify server-output files. Zero matching service-role JWTs, opaque Supabase secret keys, Resend API keys, or hardcoded database credentials were detected. No server-secret variable names were present in the client assets.
- This is a pattern-based scan, not proof against every possible disguised secret. The workspace's automated security scans reported no findings, but inspected its starter app, not the uploaded archive or the existing production database.
- Vite's successful build is not a separate TypeScript typecheck, two-account verification, a live cron test, or a completed Netlify deployment. Build-size warnings are not build errors.