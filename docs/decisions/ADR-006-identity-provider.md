# ADR-006: Identity provider for Phase 2
Status: APPROVED by owner 2027-01-01 (invitation-only, Cloudflare Free plan only; see FREE-PLAN-REQUIREMENT.md, which overrides the Workers Paid notes below). Date: 2027-01-01. Base: erp-development a07b6e9.

## Context
The repository has Identity (email only), Session (no token column), TenantIdentity, our own RBAC with RLS, and no credential storage. The API runs on Workers with PostgreSQL. Existing Cloudflare account has no Hyperdrive config or ERP resources.

## Options
| Criterion | Better Auth (library, our database) | Clerk (managed) | Auth0 (managed) | Keycloak (self-hosted) |
|---|---|---|---|---|
| Workers | verified in local workerd spike | SDK over HTTPS (not tested) | OIDC over HTTPS (not tested) | OIDC over HTTPS; server needs a separate Java host |
| Data and PostgreSQL | same database | vendor holds users; sync needed | vendor holds users; sync needed | own database |
| MFA | TOTP, backup codes, passkey plugin | paid Pro plan | not on Free | built in |
| Enterprise SSO | SSO plugin (not tested) | 1 connection, then about 75 USD each per month | 1 free, 3 on B2B Essentials, then about 100 USD | built in |
| Organizations | we keep our own | org features and add-on fees | 5 on Free | realms/groups |
| Lock-in | low | high | high | low |
| We operate | auth security, email delivery, patching | little | little | a server, upgrades, backups |
| Cost | library free; Workers paid plan; email provider | 25 USD/month plus add-ons | Free, B2B from about 150 USD/month | hosting |

Prices come from third-party summaries read on 2027-01-01 (frontegg.com and clerk.com guides, coderacle.com); confirm on vendor pricing pages.
A custom password system was rejected. Cloudflare Access protects internal tools and is not ERP end-user authentication.

## Spike (disposable, not committed)
better-auth 1.7.32, wrangler dev, local Hyperdrive binding, PostgreSQL 16: sign-up 200, sign-in 200, wrong password 401, session read, HttpOnly SameSite=Lax cookie, two-factor enable 200. Wall time 117-171 ms. Node native scrypt at N=16384, r=16 took about 80 ms here.
NOT verified: deployed Worker CPU and memory, Secure cookie over HTTPS, passkeys, SSO, email flows.

## Recommendation
Better Auth, with our tenancy, RBAC and RLS unchanged (do not use its organization plugin).

## Design if approved
- One user id: Better Auth user id equals Identity.id.
- Auth tables are reachable only by a new `erp_auth` database role; `erp_app` cannot read password hashes, tokens or TOTP secrets.
- Session records come from Better Auth; the unused Session table is retired after a data check.
- Rate limits stored in the database, not in memory. Turnstile on sign-up and reset.
- Check how session tokens are stored at rest and harden if plaintext (the spike shows a token column).
- The existing `Authenticator` interface in packages/core is the only integration point.

## Risks
CPU time: password hashing needs the Workers Paid plan (the free 10 ms limit is far below it). We own security updates. Library defects affect us directly; pin versions.

## Fallback
Identity.id and the Authenticator interface keep the ERP provider independent. Moving to Clerk, Auth0 or Keycloak means importing users and replacing one adapter; password hashes may need a reset if the target cannot import scrypt.

## Decisions needed
1. Approve Better Auth (or name another).
2. Workers Paid plan.
3. PostgreSQL host, needed for real Cloudflare tests.
4. Email provider for verification and reset.
5. Open self-registration, or invitation only (recommended).
