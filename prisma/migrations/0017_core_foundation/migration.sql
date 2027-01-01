-- Rollback: drop IdentityRole, ConfigEntry, ConfigHistory, the audit trigger and the added columns.
ALTER TABLE "AuditEvent" ADD COLUMN "companyId" UUID, ADD COLUMN "outcome" TEXT NOT NULL DEFAULT 'SUCCESS' CHECK ("outcome" IN ('SUCCESS','DENIED','FAILURE'));
ALTER TABLE "OutboxEvent" ADD COLUMN "companyId" UUID, ADD COLUMN "eventVersion" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "correlationId" TEXT;

CREATE FUNCTION audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'AuditEvent is append-only'; END $$;
CREATE TRIGGER audit_event_immutable BEFORE UPDATE OR DELETE ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION audit_append_only();

CREATE UNIQUE INDEX IF NOT EXISTS "Role_tenant_id_uq" ON "Role"("tenantId","id");
CREATE TABLE "IdentityRole" (
  "tenantId" UUID NOT NULL,
  "identityId" UUID NOT NULL,
  "roleId" UUID NOT NULL,
  PRIMARY KEY ("tenantId","identityId","roleId"),
  FOREIGN KEY ("tenantId","identityId") REFERENCES "TenantIdentity"("tenantId","identityId") ON DELETE CASCADE,
  FOREIGN KEY ("tenantId","roleId") REFERENCES "Role"("tenantId","id") ON DELETE CASCADE
);
CREATE TABLE "ConfigEntry" (
  "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
  "scope" TEXT NOT NULL CHECK ("scope" IN ('tenant','company','branch')),
  "scopeId" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "version" INTEGER NOT NULL,
  PRIMARY KEY ("tenantId","scope","scopeId","key")
);
CREATE TABLE "ConfigHistory" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE,
  "scope" TEXT NOT NULL,
  "scopeId" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "version" INTEGER NOT NULL,
  "actorId" UUID NOT NULL,
  "changedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ConfigHistory_lookup" ON "ConfigHistory"("tenantId","scope","scopeId","key");

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['IdentityRole','ConfigEntry','ConfigHistory'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING ("tenantId" = NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK ("tenantId" = NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid)', t);
  END LOOP;
END $$;
