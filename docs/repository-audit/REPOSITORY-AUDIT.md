# Repository audit (base: erp-development + 0016)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


- Stack: TypeScript 5.9, pnpm workspace, Prisma 7 with `@prisma/adapter-pg`, PostgreSQL, Redis (phase 7 checks). Generator is `prisma-client-js` (prisma/schema.prisma).
- Packages: platform (auth, tenancy, db, security, control-plane, billing, workflow, automation, queue, cache, api contracts) and packages/domains (13 contracts).
- No HTTP server, UI or wrangler configuration. Deployment files: infra/phase-7/docker-compose.yml only.
- CI: .github/workflows/erp-validation.yml. No lockfile committed.
- Root *.spec.ts files are outside `pnpm test`.
