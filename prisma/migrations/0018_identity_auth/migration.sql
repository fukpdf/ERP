-- Authentication data lives in its own schema, reachable only by the erp_auth role.
CREATE SCHEMA auth;
SET search_path = auth;
create table "user" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null, "twoFactorEnabled" boolean);

create table "session" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" uuid not null references "user" ("id") on delete cascade);

create table "account" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "accountId" text not null, "providerId" text not null, "userId" uuid not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

create table "verification" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

create table "twoFactor" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "secret" text not null, "backupCodes" text not null, "userId" uuid not null references "user" ("id") on delete cascade, "verified" boolean, "failedVerificationCount" integer, "lockedUntil" timestamptz);

create table "rateLimit" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

create index "twoFactor_secret_idx" on "twoFactor" ("secret");

create index "twoFactor_userId_idx" on "twoFactor" ("userId");
CREATE TABLE auth.security_event (id bigserial PRIMARY KEY, "identityId" uuid, event text NOT NULL, ip text, "correlationId" text, "occurredAt" timestamptz NOT NULL DEFAULT now());
CREATE INDEX security_event_identity ON auth.security_event ("identityId","occurredAt");
CREATE TABLE auth.dev_mail (id bigserial PRIMARY KEY, recipient text NOT NULL, kind text NOT NULL, url text NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION auth.append_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'security_event is append-only'; END $$;
CREATE TRIGGER security_event_immutable BEFORE UPDATE OR DELETE ON auth.security_event FOR EACH ROW EXECUTE FUNCTION auth.append_only();
SET search_path = public;

ALTER TABLE "TenantIdentity" ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED'));

CREATE UNIQUE INDEX IF NOT EXISTS "Organization_tenant_id_uq" ON "Organization"("tenantId",id);
CREATE UNIQUE INDEX IF NOT EXISTS "BusinessUnit_tenant_id_uq" ON "BusinessUnit"("tenantId",id);
ALTER TABLE "IdentityRole" DROP CONSTRAINT "IdentityRole_pkey", ADD COLUMN id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ADD COLUMN "companyId" uuid, ADD COLUMN "branchId" uuid,
  ADD FOREIGN KEY ("tenantId","companyId") REFERENCES "Organization"("tenantId",id) ON DELETE CASCADE,
  ADD FOREIGN KEY ("tenantId","branchId") REFERENCES "BusinessUnit"("tenantId",id) ON DELETE CASCADE,
  ADD CHECK ("branchId" IS NULL OR "companyId" IS NOT NULL);
CREATE UNIQUE INDEX "IdentityRole_scope_uq" ON "IdentityRole"("tenantId","identityId","roleId","companyId","branchId") NULLS NOT DISTINCT;

CREATE TABLE "Invitation" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL REFERENCES "Tenant"(id) ON DELETE CASCADE,
  email text NOT NULL,
  "tokenHash" text NOT NULL UNIQUE,
  "roleId" uuid NOT NULL,
  "companyId" uuid, "branchId" uuid,
  "invitedBy" uuid NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "acceptedAt" timestamptz, "revokedAt" timestamptz,
  FOREIGN KEY ("tenantId","roleId") REFERENCES "Role"("tenantId",id) ON DELETE CASCADE,
  FOREIGN KEY ("tenantId","companyId") REFERENCES "Organization"("tenantId",id),
  FOREIGN KEY ("tenantId","branchId") REFERENCES "BusinessUnit"("tenantId",id)
);
ALTER TABLE "Invitation" ENABLE ROW LEVEL SECURITY; ALTER TABLE "Invitation" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Invitation" USING ("tenantId" = NULLIF(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK ("tenantId" = NULLIF(current_setting('app.tenant_id',true),'')::uuid);

-- A verified user may list their own memberships before choosing a tenant (read only).
CREATE POLICY own_membership ON "TenantIdentity" FOR SELECT USING ("identityId" = NULLIF(current_setting('app.identity_id',true),'')::uuid);
CREATE POLICY own_tenants ON "Tenant" FOR SELECT USING (EXISTS (SELECT 1 FROM "TenantIdentity" t WHERE t."tenantId" = "Tenant".id AND t."identityId" = NULLIF(current_setting('app.identity_id',true),'')::uuid AND t.status='ACTIVE'));

INSERT INTO "Permission"(id,key) SELECT gen_random_uuid(), k FROM unnest(ARRAY['platform.modules.read','users.read','users.invite','users.manage','roles.manage','audit.read','config.write']) k ON CONFLICT (key) DO NOTHING;
