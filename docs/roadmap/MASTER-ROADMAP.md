# Master roadmap and decisions
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


| Phase | Scope | Exit |
|---|---|---|
| 0 | Reconciliation and documents | owner approval |
| 1 | Merge 0016; lockfile; CI gates; restrict grants; Cloudflare spikes; API shell; module registry; design tokens | CI green, spikes decided |
| 2 | Authentication, sessions, MFA, RBAC, tenant context, login UI | cross-tenant suite green |
| 3 | Organizations, branches, master data, workflow, documents | first usable screens |
| 4-10 | Finance, sales, purchasing, inventory, HR/payroll, manufacturing, projects | module acceptance |
| 11-12 | Reporting/BI, AI | |
| 13 | Industry extensions, POS, e-commerce, others | privacy review for health data |
| 14 | Performance, security, recovery, independent pen test | release approval |

Old phases 0-8 (docs/phase-*) are treated as prior foundation work, not as completion of these phases.

## Decisions
| ADR | Decision | Status |
|---|---|---|
| 001 | erp-development is the base; Sisoft is a donor; main is reference | APPROVED by owner |
| 002 | Keep PostgreSQL, shared schema, forced RLS | PROPOSED |
| 003 | Workers + Static Assets, Hyperdrive with cache off | PROPOSED, depends on spikes |
| 004 | Modular monolith | PROPOSED |
| 005 | React + Vite, CSS-first motion | PROPOSED |

Open: database host; password hashing or identity provider; Cloudflare plan; repository visibility.
