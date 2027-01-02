# ERP handover for the next chat (2027-01-01)

Repository: https://github.com/fukpdf/ERP. Base branch: erp-development. main is an old demo; do not use it.

## State
| Phase | State |
|---|---|
| 0 reconciliation and documents | merged |
| 1 core, Worker shell, design system | merged |
| 2 identity and security | PARTIAL, merged at owner's request; see docs/roadmap/PHASE-2-STATUS.md |
| 3 onwards | not started |

## Permanent owner rules
- Cloudflare Free plan only, forever. No paid plan, resource or service without approval (docs/decisions/FREE-PLAN-REQUIREMENT.md).
- Better Auth; invitation-only registration (docs/decisions/ADR-006-identity-provider.md).
- Keep PostgreSQL and RLS. Never weaken security to fit a limit.
- No production deployment without approval. The connected Cloudflare account holds unrelated projects: do not touch them.
- Work on a new branch with a pull request; merge only when the owner says so. Never put tokens in chat or code.

## Evidence at merge
CI green on PR #6 (run 53240281742): typecheck, unit tests, security scan, browser and axe tests, Worker bundle, migrations on PostgreSQL 17, database tests, login end-to-end in local workerd.
Not verified: anything on real Cloudflare (CPU limits, Hyperdrive), email delivery.

## Where to look
packages/core, packages/identity, packages/ui, apps/worker, apps/web, prisma/migrations (latest 0018), tests, tools/bootstrap-owner.mjs, docs/README.md.

## Next, in order
1. Finish the Phase 2 "Not done" list (role editor, company/branch management and switching, invitation management, documentation).
2. With approval: free PostgreSQL host, free email tier, disposable Free-plan test deployment with caching disabled on Hyperdrive; measure sign-in CPU.
3. Phase 3 only after the owner approves.

## Prompt to paste in a new chat
Read docs/HANDOVER.md and docs/roadmap/PHASE-2-STATUS.md in github.com/fukpdf/ERP (branch erp-development). Verify the repository and CI state before changing anything. Continue the unfinished Phase 2 items on a new branch, following the permanent owner rules. Report only tests actually run.
