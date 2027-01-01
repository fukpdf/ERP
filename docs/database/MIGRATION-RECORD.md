# Migration record
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


| Migration | Content | Verified | Rollback |
|---|---|---|---|
| 0016_role_permission_rls | forced RLS on RolePermission | attack rejected | drop policy |
| 0017_core_foundation | see core changes | applied on empty PostgreSQL 16; CI uses 17 | drop new tables, trigger, columns (loses their data) |

Applied to disposable databases only.
