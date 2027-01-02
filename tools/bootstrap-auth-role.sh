#!/usr/bin/env bash
# Creates the erp_auth role. It owns no data and is the only application role that can read the auth schema.
set -euo pipefail
: "${DATABASE_URL:?}" "${AUTH_ROLE_PASSWORD:?}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v pw="$AUTH_ROLE_PASSWORD" <<'SQL'
SELECT 'CREATE ROLE erp_auth LOGIN NOSUPERUSER NOBYPASSRLS' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='erp_auth') \gexec
ALTER ROLE erp_auth PASSWORD :'pw';
ALTER ROLE erp_auth SET search_path = auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
GRANT USAGE ON SCHEMA auth, public TO erp_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA auth TO erp_auth;
REVOKE UPDATE, DELETE ON auth.security_event FROM erp_auth;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA auth TO erp_auth;
GRANT SELECT, INSERT, UPDATE ON public."Identity" TO erp_auth;
SQL
