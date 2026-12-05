# Roadmap

Preserve the uploaded application's UI, routes, authentication, server functions, and baseline import except for the requested programme configuration additions. Do not provision a replacement database.

- [x] Replace starter source and configuration with the uploaded application (original migration import requires connected database tooling).
- [x] Deployment guide, original archive build, nine tests, and literal-secret scan completed previously.
- [ ] Add programme settings SQL and secure atomic admin-only date-shifting function.
- [ ] Add admin Settings date picker, save action, and optional date-shift checkbox.
- [ ] Read configured start date and calculate Dubai working-day countdown on Dashboard.
- [ ] Test programme configuration permissions and date calculations; verify updated application build.
- [x] Explain existing database connection: Settings → General → External Supabase → Connect; select the existing production project, not a new database.
- [ ] Apply and verify programme settings on the existing database — waiting for the user's existing project connection.
- [ ] Verify save/read-back and date shifting in a signed-in admin browser session — waiting for existing backend access and a usable account.
- [ ] User two-account browser verification — requires both existing accounts.
- [ ] Netlify deployment and live cron/email verification — requires a Netlify deployment and secure runtime variables.
