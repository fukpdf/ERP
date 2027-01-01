# Tenant isolation
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


```mermaid
sequenceDiagram
  Client->>API: session cookie
  API->>DB: resolve session and membership
  API->>API: tenant and permissions from verified session
  API->>DB: BEGIN, set_config app.tenant_id local, queries, COMMIT
  DB-->>API: RLS-filtered rows
```
Rules: reject any client tenant header as a source of truth; app role is non-owner, no BYPASSRLS; control-plane role separate; cache, queue, file and object names carry the tenant; each new table ships with a cross-tenant negative test (read, insert, update, delete).
Open design: Session has its own tenant policy; login must find a session before a tenant is known. Design a narrow, audited lookup path.
