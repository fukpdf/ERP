# Phase 2 API
Cookie session. Writes are POST with `content-type: application/json` and a same-origin `Origin`.
Organization routes need `x-tenant-selection`; optional `x-company-selection` and `x-branch-selection`.
"Wide" means refused while a company is selected.

| Route | Permission | Wide |
|---|---|---|
| `/api/auth/*` | Better Auth (sign-up is blocked) | |
| POST `/api/v1/invitations/accept` | invitation token | |
| GET `/api/v1/me`, `/me/security-events` | session | |
| GET `/api/v1/context` | member | |
| GET `/api/v1/members` (scoped callers see their scope) | users.read | |
| POST `/api/v1/members/:id/status` | users.manage | yes |
| POST `/api/v1/members/:id/roles` `{action,roleId,companyId?,branchId?}` | roles.manage | yes |
| GET/POST `/api/v1/invitations`, POST `/:id/revoke` (within scope) | users.invite | |
| GET/POST `/api/v1/roles`, POST `/:id`, `/:id/delete` | roles.manage | yes |
| GET `/api/v1/companies` (only what your assignments reach) | member | |
| POST `/api/v1/companies` `{name,code,companyId?}` (companyId makes a branch) | org.manage | yes |
| POST `/api/v1/companies/:id`, `/branches/:id` `{name?,status?}` | org.manage | yes |
| POST `/api/v1/security-policy` | config.write | yes |
