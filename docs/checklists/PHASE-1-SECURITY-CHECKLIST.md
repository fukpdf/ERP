# Phase 1 security checklist
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.

- [x] Protected route denies by default
- [x] Membership, company and branch verified server-side
- [x] RLS on new tables with cross-tenant negative tests
- [x] Logs and audit metadata redacted
- [x] Permission catalogue read-only, audit append-only for the app role
- [ ] Rate limiting at the HTTP layer
- [ ] Identity table isolation
- [ ] Independent review
