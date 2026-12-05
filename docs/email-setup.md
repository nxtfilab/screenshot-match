# Email setup

Notification emails (assignment, status change, comment, due soon, overdue, daily digest) are sent
through [Resend](https://resend.com). Until the two values below are set, nothing is sent: each
email is written to the server log with the recipient redacted, and the notification is still
marked as emailed so the rest of the pipeline can be tested.

## Values to set

| Name | Required | Example | Purpose |
| --- | --- | --- | --- |
| `RESEND_API_KEY` | yes | `re_...` | Resend API key with "Sending access". |
| `MAIL_FROM` | yes | `NxtFi Ops <ops@nxtfi.ink>` | The sender. Its domain must be verified in Resend. |
| `APP_URL` | recommended | `https://ops.nxtfi.ink` | Prefix for links inside emails. Without it links are relative paths. |

These are server-side secrets. Never prefix them with `VITE_` and never commit them.

## Steps

1. In Resend, add and verify the sending domain (Domains → Add domain), and add the DNS records it
   shows (SPF, DKIM) at the domain's DNS provider. Wait until the domain shows "Verified".
2. In Resend, create an API key (API Keys → Create API key, "Sending access", limited to that domain).
3. Store the values:
   - **Lovable:** Project Settings → Secrets → add `RESEND_API_KEY`, `MAIL_FROM` and `APP_URL`.
     The preview uses them immediately; the published app picks them up at the next publish.
   - **Netlify:** Site configuration → Environment variables → add the same three, then redeploy.
4. Check it: sign in as an admin, assign a task to another account (or change a task's status),
   and confirm the email arrives. In Admin → Notifications log the row shows an "Emailed" time.

## Behaviour to know

- A person receives an email only for notification types switched on in their Settings → Preferences.
- If Resend rejects a message, the action the user took still succeeds; the notification stays
  un-emailed and the failure is written to the server log.
- Without `RESEND_API_KEY` or `MAIL_FROM`, the log line reads
  `[email] provider not configured; payload logged`.

## Daily reminders

Due-soon, overdue and digest notifications are created once a day at 08:00 Dubai time (04:00 UTC)
by a schedule that runs inside the database (`nxtfi-daily-reminders`). Nothing else is needed.

An HTTP trigger also exists for an outside scheduler:

```
POST /api/cron/daily-reminders
Authorization: Bearer <LOVABLE_CRON_SECRET>
```

It answers `401` without the right secret and `200` with the run's counts otherwise. It needs
`LOVABLE_CRON_SECRET` and the server's privileged database key in the environment. On Lovable
hosting both are provided; on another host the privileged key is not available, so rely on the
database schedule there. Use one scheduler, not both.
