# Cloudflare architecture (PROPOSED; nothing is deployed and no Cloudflare configuration exists)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.

```mermaid
flowchart LR
  B[Browser] --> E[WAF, DDoS, Turnstile] --> W[Worker: web assets and API]
  W --> H[Hyperdrive, cache off] --> P[(PostgreSQL)]
  W --> R2[(R2)]
  W --> Q[Queues] --> C[Consumer Worker] --> H
```
## Three blockers to prove in a spike before adoption
1. **Query cache and tenancy.** Hyperdrive caches reads by default (60 s plus 15 s stale). Tenant context is set with set_config, so the tenant-facing binding must be created with `--caching-disabled`. Test cross-tenant reads through Hyperdrive.
2. **Password hashing.** The current scrypt parameters need 128 MiB. Options: lower-memory parameters reviewed against OWASP with a higher p, a separate container service, or an external identity provider. Do not weaken without review.
3. **Transactions.** Every tenant query must run in one transaction with SET LOCAL (packages/db withTenantTransaction). Keep transactions short. Check Prisma interactive transactions, SKIP LOCKED and timeouts through Hyperdrive.

Also verify packages/security/src/ssrf.ts on Workers.

## Services

### Workers + Static Assets
- Purpose: API and web app in one deploy; preferred over Pages for new projects
- Existing compatibility: No server exists yet
- Limitations: 128 MB memory, CPU limits; not a long-running Node process
- Dependencies: nodejs_compat
- Security: Least-privilege bindings
- Cost: Paid plan likely needed for password hashing CPU
- Migration: New wrangler config; runtime = cloudflare for Prisma

### Hyperdrive
- Purpose: Pooled PostgreSQL access
- Existing compatibility: Prisma adapter-pg fits
- Limitations: Transaction pooling; query cache on by default
- Dependencies: External PostgreSQL
- Security: Disable caching; non-owner role
- Cost: Included in Workers plans; check current pricing
- Migration: Direct connection string, SET LOCAL per transaction

### R2
- Purpose: Documents and attachments
- Existing compatibility: None yet
- Limitations: Object store, no queries
- Dependencies: Metadata in PostgreSQL
- Security: Tenant-prefixed keys, checks before signed URLs
- Cost: Storage and operations
- Migration: Upload service

### Queues
- Purpose: Async jobs, outbox delivery
- Existing compatibility: QueueJob table exists
- Limitations: At-least-once delivery
- Dependencies: Idempotency keys
- Security: Tenant id from trusted record
- Cost: Per operation
- Migration: Adapter; keep QueueJob as ledger

### Workflows
- Purpose: Long-running approvals and provisioning
- Existing compatibility: packages/workflow is synchronous core
- Limitations: Step limits apply
- Dependencies: Idempotent steps
- Security: No secrets in step output
- Cost: Per use
- Migration: Wrap existing core

### Durable Objects
- Purpose: Per-document locks, number sequences, live presence
- Existing compatibility: None
- Limitations: Single-object throughput
- Dependencies: Only where DB locking is not enough
- Security: Tenant in object name
- Cost: Per request and duration
- Migration: Spike first

### KV
- Purpose: Public config and feature-flag cache
- Existing compatibility: None
- Limitations: Eventually consistent
- Dependencies: -
- Security: Never permissions or sessions
- Cost: Low
- Migration: None

### D1
- Purpose: Not used for ERP data
- Existing compatibility: PostgreSQL + RLS required
- Limitations: No RLS
- Dependencies: -
- Security: -
- Cost: -
- Migration: None

### Access
- Purpose: Protect admin and staging
- Existing compatibility: None
- Limitations: For workforce, not customer login
- Dependencies: Identity provider
- Security: MFA
- Cost: Per seat
- Migration: Policy setup

### Turnstile
- Purpose: Login and signup bot check
- Existing compatibility: None
- Limitations: Not authentication
- Dependencies: Login UI
- Security: Verify token server-side
- Cost: Check plan
- Migration: Add to login

### WAF and DDoS
- Purpose: Edge protection
- Existing compatibility: WAF.md is historical
- Limitations: Not a substitute for app checks
- Dependencies: Proxied domain
- Security: Managed rules, rate limits
- Cost: Plan dependent
- Migration: DNS on Cloudflare

### Secrets
- Purpose: Credentials
- Existing compatibility: None
- Limitations: Per environment
- Dependencies: Wrangler
- Security: Rotation plan
- Cost: Included
- Migration: Move from env files

### Observability
- Purpose: Logs, traces, analytics
- Existing compatibility: Correlation contract only
- Limitations: Sampling and retention limits
- Dependencies: -
- Security: Redact PII
- Cost: Volume based
- Migration: Structured logging

## Environments, backup, rollback
Separate dev, staging and production: Workers environments, databases, buckets, queues and secrets. Backups: provider point-in-time recovery plus tested pg_dump restore; R2 copy policy. Rollback: previous Worker version; database changes expand then contract; PostgreSQL host is unchanged, so leaving Cloudflare means redeploying the API elsewhere.
Database host is an open decision. Prices and limits must be checked on Cloudflare's current pages before approval.
Sources: developers.cloudflare.com/hyperdrive/configuration/connection-pooling , developers.cloudflare.com/workers/best-practices/workers-best-practices/ , prisma.io/docs/guides/v7/deployment/cloudflare-workers
