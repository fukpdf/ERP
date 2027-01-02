# Phase 2 status (PARTIAL)
Base a07b6e9, branch phase-2/identity-auth-security. Nothing deployed.

## Done and tested
Better Auth with invitation-only accounts; sign-in, sign-out, expiry, password change and reset; TOTP and single-use recovery codes; tenant-enforced MFA; database rate limit and account lock; session list and revoke-others (UI); tenant, company and branch scoped role assignment; escalation checks; member suspend and invite; security event log; separate erp_auth database role (migration 0018).
Files: packages/identity, apps/worker, apps/web/src/account.tsx, tests/db/identity.db.test.ts, tools/bootstrap-owner.mjs, tools/bootstrap-auth-role.sh.

## Not done (next chat)
- Real Cloudflare Free test of CPU limits; real Hyperdrive; email provider (only local test mail).
- Turnstile; passkeys; enterprise SSO; email change; account deactivation UI; device management per session.
- Role and permission editor, role templates, record-level and amount-based permissions, platform roles.
- Company and branch management and switching in the UI; ownership transfer; invitation list and revoke.
- Old public."Session" table not retired; Better Auth session tokens are stored as issued (readable only by erp_auth).
- Queue consumer; full browser end-to-end tests in CI (sign-in, MFA, organization switch); screen reader testing.
- Documentation: threat model, API reference, deployment and troubleshooting guides; module tracker update.
- Account lock can be used to lock a known email for 15 minutes.

## Run locally
Apply migrations; run tools/phase-7/bootstrap-app-role.sh and tools/bootstrap-auth-role.sh; `pnpm test:db` with DATABASE_URL, APP_DATABASE_URL, AUTH_DATABASE_URL. For the Worker: apps/worker/.dev.vars with AUTH_SECRET, local Hyperdrive connection strings, `pnpm build:web`, `pnpm --filter @erp/worker dev`, then tools/bootstrap-owner.mjs for the first invitation.
