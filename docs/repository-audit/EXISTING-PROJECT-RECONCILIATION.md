# Existing project reconciliation
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


## Branches
| Ref | Head | Commits | Relation to erp-development |
|---|---|---|---|
| erp-development | 3485f69 | 239 | base; same as PR #1 head |
| phase-1/rbac-rls | b5fd71a | 241 | +2 |
| phase-6-security-hardening (PR #2 head) | 0e976dc | 156 | fully contained: 0 ahead, 83 behind |
| main | 952a3b3 | 13 | no common history |

## Claims
| Item | Handover said | GitHub now | Verified | Next action |
|---|---|---|---|---|
| Phase history | not mentioned | docs/phase-0..8 exist | handover was incomplete | roadmap builds on them |
| phase-6 branch | not reviewed | ancestor of base | nothing to merge | owner may delete it |
| Typecheck, tests | 0 errors, 28/28 | same | re-run PASS | keep in CI |
| Migrations | 15 + 1 | 16 | all 16 apply on PostgreSQL 16 | verify on 17 in CI |
| prisma validate | not run | - | PASS | add to CI |
| 0016 RolePermission RLS | fixed, unmerged | on branch | applied; attack test run in previous session | merge |
| Load test | not run | tools/phase-7/load-test.mjs | PASS: 256 requests, p95 210 ms (limit 250), local | not a production benchmark |
| Backup/restore | not run | script needs docker | defect in quoting; fixed and passing in PR #4 | merge #4 |
| Chaos test | not run | - | PASS in PR #4 CI | - |
| Identity, Permission | no RLS, app role can write | same | reproduced: erp_app inserts into both | restrict grants |
| AsyncLocalStorage, UnitOfWork, lifecycle | not mentioned | found only on main (lib/db, packages/core) | absent in base | port deliberately, do not assume |
| Domain packages | two-line contracts | packages/domains/* | confirmed | implement per roadmap |
| CI | not run | erp-development 3485f69 failing; PR #4 (3f198a9) all steps pass | run 53107052277 | merge #4, re-run #3 |

## Sisoft recovery
Sources are the owner's uploaded archives, not the Git tree. `SISOFT-MERGE-MANIFEST.txt` and `ERP-REPO-TRACK.md` record that the large tree never reached this repository.
- Available offline (merged, not committed): NestJS API with 43 module folders, Prisma schema with 193 models, fragments for HIS models, Next.js web with 18 .tsx files (17 are the workflow designer and its tests, plus app shell), portal stub.
- Missing or unmerged: parts of older CRM, manufacturing and control-plane archives; 15+5 HIS models exist only as fragments.
- Problems: 70 unresolved relative imports; tenant from client header; unguarded billing/CRM controllers; security module never imported; in-memory state in several modules; never built or tested.
- Duplicates: two HIS variants, repeated module archives, two tenant designs.
- Integration: port one module at a time. Best candidates: workflow designer UI, finance, inventory, sales domain logic. HIS last.
