# Phase 2 status (PARTIAL)
Base a07b6e9, branch phase-2/identity-auth-security. Nothing deployed.

## Done and tested
Better Auth with invitation-only accounts; sign-in, sign-out, expiry, password change and reset; TOTP and single-use recovery codes; tenant-enforced MFA; database rate limit and account lock; session list and revoke-others (UI); tenant, company and branch scoped role assignment; escalation checks; member suspend and invite; security event log; separate erp_auth database role (migration 0018).
Files: packages/identity, apps/worker, apps/web/src/account.tsx, tests/db/identity.db.test.ts, tools/bootstrap-owner.mjs, tools/bootstrap-auth-role.sh.

## Added on branch phase-2/completion
Fix: a company- or branch-scoped administrator could suspend any member and change tenant MFA policy. Organization actions now need tenant-wide access, and scoped callers see only members in their scope.
Added: role editor, role assignment and removal, last-administrator protection (ownership handover = assign Owner, then remove your own), invitation list and revoke, company and branch management and switching, `org.manage` (migration 0019), API reference, threat model, deployment notes.

## Not done
- Real Cloudflare Free test of CPU limits; real Hyperdrive; email provider (only local test mail). All need approval.
- Turnstile; passkeys; enterprise SSO; email change; account deactivation UI; device management per session.
- Role templates, record-level and amount-based permissions, platform roles.
- Old public."Session" table not retired (needs approval to drop); Better Auth session tokens are stored as issued.
- Queue consumer; browser tests for password reset and organization switching between two tenants; screen reader testing.
- Account lock can be used to lock a known email for 15 minutes.

## Run locally
Apply migrations; run tools/phase-7/bootstrap-app-role.sh and tools/bootstrap-auth-role.sh; `pnpm test:db` with DATABASE_URL, APP_DATABASE_URL, AUTH_DATABASE_URL. For the Worker: apps/worker/.dev.vars with AUTH_SECRET, local Hyperdrive connection strings, `pnpm build:web`, `pnpm --filter @erp/worker dev`, then tools/bootstrap-owner.mjs for the first invitation.
