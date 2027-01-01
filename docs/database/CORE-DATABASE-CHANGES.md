# Core database changes (migration 0017)
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


| Change | Reason |
|---|---|
| IdentityRole | no table assigned roles to users, so permissions could not be derived |
| ConfigEntry, ConfigHistory | versioned tenant, company and branch settings |
| AuditEvent companyId, outcome; immutability trigger | required audit fields, tamper resistance |
| OutboxEvent companyId, eventVersion, correlationId | event contract |

All new tables have forced RLS and same-tenant foreign keys. bootstrap-app-role.sh now revokes writes on Permission and update/delete on AuditEvent and ConfigHistory from erp_app.
Limits: a database owner can disable the trigger; Identity still has no RLS.
