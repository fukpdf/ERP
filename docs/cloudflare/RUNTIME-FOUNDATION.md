# Runtime
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


Verified locally: Wrangler dry-run bundle, and `wrangler dev` (workerd) served live and ready (200), protected route (401) and unknown route (404), with a local Hyperdrive binding to PostgreSQL. This is emulation, not Cloudflare's network.
Environments: local, development, staging, production in apps/worker/wrangler.jsonc with placeholder Hyperdrive ids.
NOT VERIFIED: deployed Worker, real Hyperdrive, CPU and memory limits.
Password hashing (packages/security) is not used by the Worker; the 128 MiB issue stays open for Phase 2.
