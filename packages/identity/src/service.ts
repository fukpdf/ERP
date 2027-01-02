import{createHash,randomBytes}from'node:crypto';
import{AppError,inTenant,recordAudit,runWithContext,currentContext,requirePermission,isUuid,type Sql,type Authenticator,type RequestContext}from'../../core/src/index.js';
import type{Auth,Mailer}from'./auth.js';
import{requireTenantWide,assertScope,assertAdminRemains}from'./admin.js';
export interface Deps{auth:Auth;app:Sql;authDb:Sql;mailer:Mailer;baseURL:string}
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const securityEvent=(db:Sql,event:string,identityId:string|null,ip:string|null=null,correlationId:string|null=null)=>db.query('INSERT INTO auth.security_event("identityId",event,ip,"correlationId") VALUES($1,$2,$3,$4)',[identityId,event,ip,correlationId]);
/** A principal exists only for a live Better Auth session whose ERP identity is active. */
export const authenticator=(d:Deps):Authenticator=>({async authenticate(request){
  const s=await d.auth.api.getSession({headers:request.headers});if(!s)return null;
  const r=await d.authDb.query(`SELECT 1 FROM public."Identity" WHERE id=$1 AND status='ACTIVE'`,[s.user.id]);
  return r.rowCount?{identityId:s.user.id}:null;
}});
export async function myOrganizations(app:Sql,identityId:string){
  await app.query('BEGIN');
  try{await app.query("SELECT set_config('app.identity_id',$1,true)",[identityId]);
    const r=await app.query(`SELECT t.id,t.name FROM "Tenant" t JOIN "TenantIdentity" m ON m."tenantId"=t.id WHERE m."identityId"=$1 AND m.status='ACTIVE' ORDER BY t.name`,[identityId]);
    await app.query('COMMIT');return r.rows as{id:string;name:string}[];
  }catch(e){await app.query('ROLLBACK');throw e}
}
/** Nobody may hand out, or act on, permissions they do not hold themselves. */
async function assertWithinOwn(db:Sql,roleId:string){
  const role=await db.query('SELECT 1 FROM "Role" WHERE id=$1',[roleId]);if(!role.rowCount)throw new AppError('NOT_FOUND','Role not found');
  const r=await db.query('SELECT p.key FROM "RolePermission" rp JOIN "Permission" p ON p.id=rp."permissionId" WHERE rp."roleId"=$1',[roleId]);
  if(r.rows.some(x=>!currentContext().permissions.has(x.key)))throw new AppError('FORBIDDEN','Role exceeds your own permissions');
}
export async function invite(d:Deps,context:RequestContext,input:{email:string;roleId:string;companyId?:string|null;branchId?:string|null}){
  return runWithContext(context,async()=>{
    requirePermission('users.invite');
    const email=String(input.email??'').trim().toLowerCase(),companyId=input.companyId??context.companyId,branchId=input.branchId??context.branchId;
    if(!EMAIL.test(email)||!isUuid(input.roleId))throw new AppError('VALIDATION','Valid email and role are required');
    if(context.companyId&&companyId!==context.companyId||context.branchId&&branchId!==context.branchId)throw new AppError('FORBIDDEN','Cannot invite outside your company or branch');
    const token=randomBytes(32).toString('base64url');
    await inTenant(d.app,context.tenantId,async()=>{
      await assertWithinOwn(d.app,input.roleId);
      await assertScope(d.app,companyId,branchId);
      const r=await d.app.query(`INSERT INTO "Invitation"("tenantId",email,"tokenHash","roleId","companyId","branchId","invitedBy","expiresAt") VALUES($1,$2,$3,$4,$5,$6,$7,now()+interval '3 days') RETURNING id`,[context.tenantId,email,sha(token),input.roleId,companyId,branchId,context.userId]);
      await recordAudit(d.app,{action:'user.invited',resourceType:'invitation',resourceId:r.rows[0].id,outcome:'SUCCESS'});
    });
    await d.mailer.send({to:email,kind:'invitation',url:`${d.baseURL}/#/invite?tenant=${context.tenantId}&token=${token}`});
  });
}
/** The only way an account is created. Holding the emailed token proves control of the address. */
export async function acceptInvitation(d:Deps,input:{tenantId:string;token:string;name?:string;password?:string},signedInId:string|null){
  if(!isUuid(input.tenantId)||typeof input.token!=='string'||input.token.length<20)throw new AppError('VALIDATION','Invalid invitation');
  const invitation=await inTenant(d.app,input.tenantId,async()=>(await d.app.query(`UPDATE "Invitation" SET "acceptedAt"=now() WHERE "tokenHash"=$1 AND "tenantId"=$2 AND "acceptedAt" IS NULL AND "revokedAt" IS NULL AND "expiresAt">now() RETURNING *`,[sha(input.token),input.tenantId])).rows[0]);
  if(!invitation)throw new AppError('NOT_FOUND','Invitation is invalid, used or expired');
  try{
    const existing=(await d.authDb.query('SELECT id FROM auth."user" WHERE email=$1',[invitation.email])).rows[0];
    let id:string;
    if(existing){
      if(signedInId!==existing.id)throw new AppError('UNAUTHENTICATED','Sign in with the invited account, then open the link again');
      id=existing.id;
    }else{
      const password=input.password??'',name=String(input.name??'').trim();
      if(!name||password.length<12||password.length>128)throw new AppError('VALIDATION','Name and a password of at least 12 characters are required');
      id=(await d.auth.api.signUpEmail({body:{email:invitation.email,name,password}})).user.id;
      await d.authDb.query('UPDATE auth."user" SET "emailVerified"=true WHERE id=$1',[id]);
    }
    await d.authDb.query(`INSERT INTO public."Identity"(id,email,"updatedAt") VALUES($1,$2,now()) ON CONFLICT (id) DO NOTHING`,[id,invitation.email]);
    await inTenant(d.app,input.tenantId,async()=>{
      await d.app.query('INSERT INTO "TenantIdentity"("tenantId","identityId") VALUES($1,$2) ON CONFLICT DO NOTHING',[input.tenantId,id]);
      await d.app.query('INSERT INTO "IdentityRole"("tenantId","identityId","roleId","companyId","branchId") VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[input.tenantId,id,invitation.roleId,invitation.companyId,invitation.branchId]);
    });
    await securityEvent(d.authDb,'invitation.accepted',id);
    return{identityId:id};
  }catch(error){
    await inTenant(d.app,input.tenantId,()=>d.app.query('UPDATE "Invitation" SET "acceptedAt"=NULL WHERE id=$1',[invitation.id]));
    throw error;
  }
}
export async function listMembers(app:Sql,context:RequestContext){
  return runWithContext(context,()=>{requirePermission('users.read');return inTenant(app,context.tenantId,async()=>(await app.query(
    `SELECT i.id,i.email,m.status,array_remove(array_agg(DISTINCT r.name),NULL) roles,COALESCE(json_agg(json_build_object('roleId',r.id,'name',r.name,'companyId',ir."companyId",'branchId',ir."branchId")) FILTER (WHERE r.id IS NOT NULL),'[]') assignments FROM "TenantIdentity" m JOIN "Identity" i ON i.id=m."identityId" LEFT JOIN "IdentityRole" ir ON ir."tenantId"=m."tenantId" AND ir."identityId"=m."identityId" LEFT JOIN "Role" r ON r.id=ir."roleId" WHERE $1::uuid IS NULL OR (ir."companyId"=$1 AND ($2::uuid IS NULL OR ir."branchId"=$2)) GROUP BY i.id,i.email,m.status ORDER BY i.email`,[context.companyId,context.branchId])).rows)});
}
export async function listRoles(app:Sql,context:RequestContext){
  return runWithContext(context,()=>{requirePermission('users.read');return inTenant(app,context.tenantId,async()=>(await app.query('SELECT id,name FROM "Role" ORDER BY name')).rows)});
}
export async function setMemberStatus(app:Sql,context:RequestContext,identityId:string,status:'ACTIVE'|'SUSPENDED'){
  return runWithContext(context,()=>{
    requirePermission('users.manage');requireTenantWide();
    if(!isUuid(identityId)||!['ACTIVE','SUSPENDED'].includes(status))throw new AppError('VALIDATION','Invalid request');
    if(identityId===context.userId)throw new AppError('FORBIDDEN','You cannot change your own membership');
    return inTenant(app,context.tenantId,async()=>{
      await app.query('SELECT pg_advisory_xact_lock(hashtext($1))',[context.tenantId]);
      const roles=await app.query('SELECT "roleId" FROM "IdentityRole" WHERE "identityId"=$1',[identityId]);
      for(const row of roles.rows)await assertWithinOwn(app,row.roleId);
      const r=await app.query('UPDATE "TenantIdentity" SET status=$2 WHERE "identityId"=$1',[identityId,status]);
      if(!r.rowCount)throw new AppError('NOT_FOUND','Member not found');
      await assertAdminRemains(app);
      await recordAudit(app,{action:'membership.status',resourceType:'identity',resourceId:identityId,outcome:'SUCCESS',metadata:{status}});
    });
  });
}
