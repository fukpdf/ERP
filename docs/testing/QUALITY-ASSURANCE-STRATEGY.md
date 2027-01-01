# Quality strategy
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


Gates per pull request: frozen install, prisma validate and generate, typecheck, unit tests, migrations on empty PostgreSQL 17, RLS negative tests, secret scan; later: lint, API tests, end-to-end, accessibility, bundle budget.
Current evidence (local, Node 22, PostgreSQL 16): typecheck 0 errors; 28/28 tests; 16 migrations apply; prisma validate PASS; RLS and queue runtime checks PASS; load check p95 210 ms; backup/restore and chaos pass in GitHub CI on PR #4 (PostgreSQL 17), which does not include migration 0016. Lint does not exist. Performance and accessibility baselines: NOT MEASURED (no UI).
