import{AppError,inTenant,recordAudit,runWithContext,currentContext,requirePermission,isUuid,type Sql,type RequestContext}from'../../core/src/index.js';

/** Tenant-level administration is never available through a company- or branch-scoped assignment. */
export function requireTenantWide(){if(currentContext().companyId)throw new AppError('FORBIDDEN','This action needs organization-wide access. Clear the company selection.')}
const invalid=(message='Invalid request')=>new AppError('VALIDATION',message);
const text=(v:unknown,label:string,max=100)=>{const s=typeof v==='string'?v.trim():'';if(!s||s.length>max)throw invalid(`${label} is required (up to ${max} characters)`);return s};
const holds=(keys:string[])=>{if(keys.some(k=>!currentContext().permissions.has(k)))throw new AppError('FORBIDDEN','Role exceeds your own permissions')};
/** One transaction in the caller's tenant; administrative writes are serialized per tenant. */
async function admin<T>(db:Sql,context:RequestContext,permission:string,work:()=>Promise<T>):Promise<T>{
  return runWithContext(context,async()=>{
    requirePermission(permission);requireTenantWide();
    try{return await inTenant(db,context.tenantId,async()=>{await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[context.tenantId]);return work()})}
    catch(e){if((e as{code?:string}).code==='23505')throw new AppError('CONFLICT','That name or code is already in use');throw e}
  });
}
const audit=(db:Sql,action:string,resourceType:string,resourceId:string,metadata?:Record<string,unknown>)=>recordAudit(db,{action,resourceType,resourceId,outcome:'SUCCESS',metadata});
/** Rolls the change back if it would leave the organization with nobody able to administer it. */
export async function assertAdminRemains(db:Sql){
  const r=await db.query(`SELECT 1 FROM "TenantIdentity" m JOIN "IdentityRole" ir ON ir."tenantId"=m."tenantId" AND ir."identityId"=m."identityId" AND ir."companyId" IS NULL
    JOIN "RolePermission" rp ON rp."roleId"=ir."roleId" JOIN "Permission" p ON p.id=rp."permissionId"
    WHERE m."tenantId"=$1 AND m.status='ACTIVE' AND p.key IN('roles.manage','users.manage') GROUP BY m."identityId" HAVING count(DISTINCT p.key)=2 LIMIT 1`,[currentContext().tenantId]);
  if(!r.rowCount)throw new AppError('CONFLICT','The organization must keep at least one administrator');
}
async function rolePermissions(db:Sql,roleId:string):Promise<string[]>{
  if(!isUuid(roleId)||!(await db.query('SELECT 1 FROM "Role" WHERE id=$1',[roleId])).rowCount)throw new AppError('NOT_FOUND','Role not found');
  return(await db.query('SELECT p.key FROM "RolePermission" rp JOIN "Permission" p ON p.id=rp."permissionId" WHERE rp."roleId"=$1',[roleId])).rows.map(r=>r.key);
}
export async function roleCatalog(db:Sql,context:RequestContext){
  return admin(db,context,'roles.manage',async()=>({
    permissions:(await db.query('SELECT key FROM "Permission" ORDER BY key')).rows.map(r=>r.key as string),
    roles:(await db.query(`SELECT r.id,r.name,array_remove(array_agg(p.key ORDER BY p.key),NULL) permissions FROM "Role" r LEFT JOIN "RolePermission" rp ON rp."roleId"=r.id LEFT JOIN "Permission" p ON p.id=rp."permissionId" GROUP BY r.id,r.name ORDER BY r.name`)).rows,
  }));
}
/** roleId null creates a role. */
export async function saveRole(db:Sql,context:RequestContext,roleId:string|null,input:{name?:unknown;permissions?:unknown}){
  return admin(db,context,'roles.manage',async()=>{
    const name=text(input.name,'Role name'),keys=input.permissions;
    if(!Array.isArray(keys)||keys.length>500||!keys.every(k=>typeof k==='string'))throw invalid('Permissions must be a list');
    const wanted=[...new Set(keys as string[])];
    const found=await db.query('SELECT id FROM "Permission" WHERE key=ANY($1)',[wanted]);
    if(found.rows.length!==wanted.length)throw invalid('Unknown permission');
    holds(wanted);
    let id=roleId;
    if(id){holds(await rolePermissions(db,id));await db.query('UPDATE "Role" SET name=$2 WHERE id=$1',[id,name]);await db.query('DELETE FROM "RolePermission" WHERE "roleId"=$1',[id])}
    else id=(await db.query('INSERT INTO "Role"(id,"tenantId",name) VALUES(gen_random_uuid(),$1,$2) RETURNING id',[context.tenantId,name])).rows[0].id as string;
    for(const p of found.rows)await db.query('INSERT INTO "RolePermission"("roleId","permissionId") VALUES($1,$2)',[id,p.id]);
    await assertAdminRemains(db);
    await audit(db,roleId?'role.updated':'role.created','role',id!,{name,permissions:wanted});
    return id!;
  });
}
export async function deleteRole(db:Sql,context:RequestContext,roleId:string){
  return admin(db,context,'roles.manage',async()=>{
    holds(await rolePermissions(db,roleId));
    const used=await db.query(`SELECT 1 FROM "IdentityRole" WHERE "roleId"=$1 UNION ALL SELECT 1 FROM "Invitation" WHERE "roleId"=$1 AND "acceptedAt" IS NULL AND "revokedAt" IS NULL AND "expiresAt">now() LIMIT 1`,[roleId]);
    if(used.rowCount)throw new AppError('CONFLICT','Role is assigned or has a pending invitation');
    await db.query('DELETE FROM "Role" WHERE id=$1',[roleId]);
    await audit(db,'role.deleted','role',roleId);
  });
}
/** A branch must belong to the named company; the foreign keys alone only prove the same tenant. */
export async function assertScope(db:Sql,companyId:string|null,branchId:string|null){
  if(companyId===null&&branchId===null)return;
  if(!isUuid(companyId)||(branchId!==null&&!isUuid(branchId)))throw invalid('Invalid company or branch');
  const r=branchId
    ?await db.query(`SELECT 1 FROM "BusinessUnit" WHERE id=$1 AND "organizationId"=$2 AND status='ACTIVE'`,[branchId,companyId])
    :await db.query(`SELECT 1 FROM "Organization" WHERE id=$1 AND status='ACTIVE'`,[companyId]);
  if(!r.rowCount)throw invalid('Invalid company or branch');
}
export async function changeMemberRole(db:Sql,context:RequestContext,identityId:string,input:{action?:unknown;roleId?:unknown;companyId?:unknown;branchId?:unknown}){
  return admin(db,context,'roles.manage',async()=>{
    const roleId=input.roleId as string,companyId=(input.companyId||null) as string|null,branchId=(input.branchId||null) as string|null;
    if(!['add','remove'].includes(input.action as string)||!isUuid(identityId))throw invalid();
    holds(await rolePermissions(db,roleId));
    if(!(await db.query('SELECT 1 FROM "TenantIdentity" WHERE "identityId"=$1',[identityId])).rowCount)throw new AppError('NOT_FOUND','Member not found');
    const values=[context.tenantId,identityId,roleId,companyId,branchId];
    if(input.action==='add'){
      await assertScope(db,companyId,branchId);
      await db.query('INSERT INTO "IdentityRole"("tenantId","identityId","roleId","companyId","branchId") VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',values);
    }else{
      const r=await db.query('DELETE FROM "IdentityRole" WHERE "tenantId"=$1 AND "identityId"=$2 AND "roleId"=$3 AND "companyId" IS NOT DISTINCT FROM $4::uuid AND "branchId" IS NOT DISTINCT FROM $5::uuid',values);
      if(!r.rowCount)throw new AppError('NOT_FOUND','Assignment not found');
      await assertAdminRemains(db);
    }
    await audit(db,`role.${input.action==='add'?'assigned':'removed'}`,'identity',identityId,{roleId,companyId,branchId});
  });
}
const PENDING='i."acceptedAt" IS NULL AND i."revokedAt" IS NULL AND i."expiresAt">now()';
export async function listInvitations(db:Sql,context:RequestContext){
  return runWithContext(context,()=>{requirePermission('users.invite');return inTenant(db,context.tenantId,async()=>(await db.query(
    `SELECT i.id,i.email,r.name role,i."expiresAt" FROM "Invitation" i JOIN "Role" r ON r.id=i."roleId" WHERE ${PENDING} AND ($1::uuid IS NULL OR i."companyId"=$1) AND ($2::uuid IS NULL OR i."branchId"=$2) ORDER BY i."expiresAt"`,[context.companyId,context.branchId])).rows)});
}
export async function revokeInvitation(db:Sql,context:RequestContext,id:string){
  return runWithContext(context,()=>{requirePermission('users.invite');return inTenant(db,context.tenantId,async()=>{
    const found=(await db.query(`SELECT i."roleId" FROM "Invitation" i WHERE i.id=$1 AND ${PENDING} AND ($2::uuid IS NULL OR i."companyId"=$2) AND ($3::uuid IS NULL OR i."branchId"=$3) FOR UPDATE`,[id,context.companyId,context.branchId])).rows[0];
    if(!found)throw new AppError('NOT_FOUND','Invitation not found');
    holds(await rolePermissions(db,found.roleId));
    await db.query('UPDATE "Invitation" SET "revokedAt"=now() WHERE id=$1',[id]);
    await audit(db,'invitation.revoked','invitation',id);
  })});
}
/** Only the companies and branches the caller's own assignments reach. */
export async function listCompanies(db:Sql,context:RequestContext){
  return inTenant(db,context.tenantId,async()=>{
    const mine=(await db.query('SELECT "companyId","branchId" FROM "IdentityRole" WHERE "identityId"=$1',[context.userId])).rows;
    const tenantWide=mine.some(a=>a.companyId===null);
    const companies=(await db.query('SELECT id,name,code,status FROM "Organization" ORDER BY name')).rows.filter(c=>tenantWide||mine.some(a=>a.companyId===c.id));
    const branches=(await db.query('SELECT id,"organizationId" "companyId",name,code,status FROM "BusinessUnit" ORDER BY name')).rows.filter(b=>tenantWide||mine.some(a=>a.companyId===b.companyId&&(a.branchId===null||a.branchId===b.id)));
    return{tenantWide,companies:companies.map(c=>({...c,wholeCompany:tenantWide||mine.some(a=>a.companyId===c.id&&a.branchId===null),branches:branches.filter(b=>b.companyId===c.id)}))};
  });
}
/** With companyId this creates a branch, without it a company. */
export async function createUnit(db:Sql,context:RequestContext,input:{name?:unknown;code?:unknown;companyId?:unknown}){
  return admin(db,context,'org.manage',async()=>{
    const name=text(input.name,'Name'),code=text(input.code,'Code',20).toUpperCase(),companyId=(input.companyId||null) as string|null;
    if(companyId)await assertScope(db,companyId,null);
    const r=companyId
      ?await db.query('INSERT INTO "BusinessUnit"(id,"tenantId","organizationId",name,code) VALUES(gen_random_uuid(),$1,$2,$3,$4) RETURNING id',[context.tenantId,companyId,name,code])
      :await db.query('INSERT INTO "Organization"(id,"tenantId",name,code) VALUES(gen_random_uuid(),$1,$2,$3) RETURNING id',[context.tenantId,name,code]);
    const id=r.rows[0].id as string;
    await audit(db,companyId?'branch.created':'company.created',companyId?'branch':'company',id,{name,code});
    return id;
  });
}
export async function updateUnit(db:Sql,context:RequestContext,kind:'companies'|'branches',id:string,input:{name?:unknown;status?:unknown}){
  return admin(db,context,'org.manage',async()=>{
    const name=input.name===undefined?null:text(input.name,'Name'),status=(input.status??null) as string|null;
    if(status!==null&&!['ACTIVE','INACTIVE'].includes(status))throw invalid();
    const table=kind==='companies'?'"Organization"':'"BusinessUnit"';
    const r=await db.query(`UPDATE ${table} SET name=COALESCE($2,name),status=COALESCE($3::"RecordStatus",status) WHERE id=$1`,[id,name,status]);
    if(!r.rowCount)throw new AppError('NOT_FOUND','Not found');
    await audit(db,`${kind==='companies'?'company':'branch'}.updated`,kind,id,{name,status});
  });
}
