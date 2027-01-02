# Deployment and troubleshooting
Nothing has been deployed. Any deployment needs owner approval and stays on the Cloudflare Free plan.

## Order (disposable test environment)
1. Apply migrations with a role that has BYPASSRLS or superuser (0019 grants `org.manage` to existing Owner roles).
2. Run `tools/phase-7/bootstrap-app-role.sh` and `tools/bootstrap-auth-role.sh`.
3. Create two Hyperdrive configurations (erp_app, erp_auth) with caching disabled.
4. Set the `AUTH_SECRET` secret and `APP_URL`. Approve an email provider, otherwise mail fails outside `local`.
5. Run `tools/bootstrap-owner.mjs`.

## Troubleshooting
- `No email provider configured`: expected outside `local`.
- Migration 0012 fails: create the `erp_control_plane` role first.
- Companies or branches missing in the switcher: they are inactive, or your role assignments do not reach them.
- "This action needs organization-wide access": set Company to "All companies".
