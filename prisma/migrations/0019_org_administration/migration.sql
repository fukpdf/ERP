-- Permission to manage companies and branches. Existing Owner roles receive it.
-- The migrating role must be able to see all tenants (superuser or BYPASSRLS) for the grant to apply.
INSERT INTO "Permission"(id,key) VALUES (gen_random_uuid(),'org.manage') ON CONFLICT (key) DO NOTHING;
INSERT INTO "RolePermission"("roleId","permissionId")
SELECT r.id,p.id FROM "Role" r CROSS JOIN "Permission" p WHERE r.name='Owner' AND p.key='org.manage'
ON CONFLICT DO NOTHING;
