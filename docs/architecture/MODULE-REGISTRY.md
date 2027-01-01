# Module registry
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


A manifest declares id, name, version, description, dependencies, permissions, routes, navigation, database needs, config keys and an initialize hook (registry.ts). Route and navigation permissions must be declared.
States: REGISTERED, ENABLED, INITIALIZING, ACTIVE, FAILED, DISABLED. UPDATING is reserved; no upgrade process exists yet.
The registry is process-wide and in memory. Per-tenant enablement will use the Entitlement table and is not implemented. Only `platform-core` is registered.
