-- RolePermission has no tenantId column; isolate it through its parent Role.
ALTER TABLE "RolePermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RolePermission" FORCE ROW LEVEL SECURITY;
CREATE POLICY "role_permission_tenant_isolation" ON "RolePermission"
USING (EXISTS (SELECT 1 FROM "Role" r WHERE r.id = "RolePermission"."roleId"
  AND r."tenantId" = NULLIF(current_setting('app.tenant_id', true), '')::uuid))
WITH CHECK (EXISTS (SELECT 1 FROM "Role" r WHERE r.id = "RolePermission"."roleId"
  AND r."tenantId" = NULLIF(current_setting('app.tenant_id', true), '')::uuid));
