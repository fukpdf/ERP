# Database
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


PostgreSQL, 58 Prisma models, 16 migrations; RLS and FORCE RLS on all tables except Identity and Permission. Domains: identity/RBAC, master data, accounting, purchasing, sales, HR/payroll, CRM, projects, manufacturing, workflow, control plane, billing, queue.
```mermaid
erDiagram
  Tenant ||--o{ Organization : has
  Organization ||--o{ BusinessUnit : has
  Tenant ||--o{ Role : has
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : in
  Identity ||--o{ Session : has
  Tenant ||--o{ TenantIdentity : members
  Identity ||--o{ TenantIdentity : joins
```
Rules: every tenant table has tenantId and an RLS policy in the same migration; same-tenant foreign keys; money as decimal with currency; posted journals are immutable; each module owns its tables. Gaps: Department, Location, per-company settings, grants on global tables. Column-level drift between schema and migrations is NOT VERIFIED.
