# Project constitution
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


1. Preserve and reuse working code. No rebuild, no silent removal.
2. PostgreSQL stays. Cloudflare-first for everything around it; any database move needs a migration, risk and rollback plan and owner approval.
3. Tenant identity comes from a verified session, never from a client header. Database RLS is a second layer, not the only one.
4. One central design system. No per-module animation code.
5. Work on a new branch, merge by pull request, never push to main or erp-development. No deployment without explicit authorization.
6. No secrets or tokens in code, documents or chat.
7. A claim needs a file path or commit. Otherwise mark it NOT VERIFIED.
8. Every module passes architecture, security, database and test review before it is called implemented.
