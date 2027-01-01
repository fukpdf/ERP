# Master architecture (PROPOSED)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


```mermaid
flowchart TB
  UI[Web app and design system] --> API[API on Workers]
  API --> Core[ERP core]
  Core --> Biz[Business modules]
  Biz --> Ind[Industry extensions]
  API --> DB[(PostgreSQL)]
```
Modular monolith. Core: identity, tenancy, organizations, RBAC, audit, notifications, workflow and approvals, documents, module registry, configuration, integrations. A module declares id, version, dependencies, permissions, routes, UI entries and migrations; a tenant entitlement enables it. Disabled modules are hidden in UI and rejected by the API. Tables of disabled modules may exist; data is not exposed.

## Tenant hierarchy
```mermaid
flowchart TB
  Platform --> Tenant --> Company[Company: Organization] --> Branch[Branch: BusinessUnit] --> Location --> Warehouse
  Branch --> Department
```
Department, Location and an explicit company type are not in the schema yet. Currency, language, time zone and tax belong to the company, with user display preferences.

## Integrations
REST under /v1 with OpenAPI; outbox (OutboxEvent) to Queues; signed, idempotent webhooks; per-tenant provider credentials encrypted.

## AI
```mermaid
flowchart LR
  User --> Check[Tenant and permission check] --> Orchestrator --> Adapter[Provider adapter] --> Provider
  Orchestrator --> Usage[Usage and cost log]
  Orchestrator --> Approve[Human approval for actions]
```
Keys server-side only; per-tenant model settings; no paid calls without approval.
