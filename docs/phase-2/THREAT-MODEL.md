# Phase 2 threat model
| Threat | Control | Remaining risk |
|---|---|---|
| Cross-tenant access | forced RLS, server-side membership check | migrating role bypasses RLS |
| Scoped administrator acting tenant-wide | `requireTenantWide` on organization actions | new routes must call it |
| Privilege escalation via roles | cannot grant, edit or remove permissions you lack | |
| Organization left without an administrator | last-administrator check under a per-tenant lock | account deactivation must reuse it when built |
| Password guessing | rate limit, account lock | a known email can be locked for 15 minutes |
| Cross-site writes | Origin and content-type check, SameSite=Lax | no Turnstile yet |
| Stolen database read | separate auth role, hashed passwords and invitation tokens | session tokens stored as issued |
