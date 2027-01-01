# ERP core
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


| Concern | File (packages/core/src) |
|---|---|
| Errors and public error shape | errors.ts |
| Structured, redacted logs | logger.ts |
| Module registry and lifecycle | registry.ts |
| Configuration | config.ts, stores.ts |
| Tenant and company context | context.ts, stores.ts |
| Events, outbox, audit | events.ts, stores.ts, cloudflare.ts |
| Service container, environment, health | runtime.ts |

Request flow: authenticate, choose organization, verify membership, freeze context (AsyncLocalStorage), check permission, work inside a tenant transaction, write audit and outbox in the same transaction.
Reused: withTenantTransaction pattern, existing RLS, AuditEvent and OutboxEvent tables, correlation id idea. The new stores use `pg` directly so they run on Workers without changing the Prisma generator; packages/db stays for Node jobs.
Authentication is an interface only (`Authenticator`). Login and session lookup are Phase 2.
