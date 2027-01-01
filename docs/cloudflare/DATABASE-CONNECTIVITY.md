# Database connectivity
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


One `pg` client per request through the HYPERDRIVE binding, closed after use. Tenant context is `set_config(..., true)` inside BEGIN/COMMIT.
Required before any deployment: create each Hyperdrive config with `--caching-disabled` and the non-owner erp_app role, then run cross-tenant tests through it.
