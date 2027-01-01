# Guidelines
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


Commands: pnpm install --frozen-lockfile; pnpm validate; pnpm build:web; pnpm test:ui; pnpm test:db (DATABASE_URL and APP_DATABASE_URL on a disposable database); pnpm --filter @erp/web dev; pnpm --filter @erp/worker dev.
New module: manifest; migration with RLS in the same file; permission check in the handler; audit and outbox inside the tenant transaction; cross-tenant negative tests. No lint tool is configured.
