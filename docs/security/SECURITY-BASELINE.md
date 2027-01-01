# Security baseline
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


No compliance is claimed. Present: forced RLS (most tables), scrypt, AES-256-GCM, CSRF token, headers, rate-limit and redaction primitives (packages/security). They are libraries: nothing calls them from an HTTP server yet.

| Threat | Control required |
|---|---|
| Cross-tenant access | session-derived tenant, RLS, negative tests, cache off |
| Privilege escalation | deny by default, restricted grants, separation of duties for payments |
| Credential attack | rate limit, Turnstile, MFA, reviewed hashing |
| XSS, CSRF, injection | CSP, CSRF tokens, schema validation, parameterized SQL |
| File abuse | type and size checks, scanning, private buckets |
| SSRF | allowlist |
| Data loss | tested restore |
| Secret leak | Worker secrets, rotation, scanning |

Open risks: global table grants; no lockfile; no authentication flow; a GitHub token was shared in chat (owner must revoke); the repository is public.
