# Roadmap

Scope: deployment handoff for the supplied application archive; no UI, route, server-function, authentication, or database changes.

The application's prior production phases are marked complete based on the owner's supplied production-completion statement, not a fresh verification of the live backend in this workspace.

- [x] Phase 1 — database, roles, and baseline completed (owner-reported).
- [x] Phase 2 — server functions completed (owner-reported); source preserved unchanged.
- [x] Phase 3 — navigation and access views completed (owner-reported); source preserved unchanged.
- [x] Phase 4 — dashboard completed (owner-reported); source preserved unchanged.
- [x] Phase 5 — operational screens and workflows completed (owner-reported); source preserved unchanged.
- [x] Phase 6 — reminders and email implementation completed (owner-reported); existing provider and schedule preserved.
- [x] Phase 7 — artifact build passed with zero errors; 9 existing tests passed.
- [x] Deployment documentation and literal-secret scan completed; Netlify-targeted build passed.
- [ ] User two-account browser verification — requires the owner to exercise both accounts against the deployed application.
- [ ] Netlify deployment — requires a Netlify site, secure runtime variables, deployment, and live endpoint verification.

## Programme configuration request

- [ ] Replace the starter application with the uploaded application and preserve its existing authentication and baseline import.
- [ ] Verify the imported application preview and complete deployment documentation in this workspace.
- [ ] Add programme settings table and secure admin-only date-shift function to the existing backend.
- [ ] Add the admin start-date picker and optional date-shift checkbox on Settings.
- [ ] Read the configured start date and recalculate dates on Dashboard.
- [ ] Verify rules with tests and verify the updated archive build.
- [ ] Apply and verify the database change — blocked until the existing backend is connected to this workspace; do not provision a replacement database.