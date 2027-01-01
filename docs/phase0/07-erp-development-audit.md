# erp-development audit (commit 3485f69, 2026-10-03; audited 2027-01-01)

## Verified here (Node 22, pnpm 10.17.1, PostgreSQL 16, Redis)
- install, prisma generate (schema engine stubbed), typecheck (0 errors), 28/28 tests, source security scan: pass
- 15 migrations apply when role erp_control_plane exists (infra/phase-7/postgres-init.sql creates it)
- 58 models = 58 tables (names only; columns not compared)
- tools/phase-7/runtime-verify.mjs: cross-tenant row not visible; tools/phase-8/runtime-verify.ts: queue PASS
- NOT run: prisma validate, prisma migrate deploy, load, backup/restore, chaos. CI uses PostgreSQL 17.

## What exists
Platform packages: tenancy, db tenant transaction, security primitives, control-plane, billing, workflow, automation, queue, cache.
## What does not exist
- No HTTP server or UI found.
- All 13 packages/domains/* are two-line contracts. Business tables exist; business logic does not.
- auth is a session-activity check only; no login flow.
- The root *.spec.ts files are not run by `pnpm test`; the one sampled is a skipped placeholder.
- No lockfile.

## Findings
| Sev | Finding | Status |
|---|---|---|
| High | RolePermission had no RLS: tenant B could add a permission to tenant A's role (reproduced) | FIXED by migration 0016, verified locally, not pushed |
| Medium | Permission catalog and Identity have no RLS; bootstrap grants erp_app full DML on all tables | OPEN: restrict grants |
| Medium | SubscriptionPlan is readable with any tenant setting (likely intended) | NEEDS VERIFICATION |
| Medium | No lockfile | OPEN |

## Status of the 13 business modules
accounting, crm, finance, hr, inventory, manufacturing, masterdata, organization, payroll, projects, purchasing, reporting, sales: NOT STARTED (schema only where tables exist).

## Next (Phase 1)
1. Apply 0016 and restrict grants. 2. Commit lockfile. 3. Authentication and API server with deny-by-default. 4. Port Sisoft modules one at a time, starting with masterdata, then accounting.
