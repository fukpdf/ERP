import{currentContext,type MembershipStore}from'./context.js';
import type{DomainEvent,EventPublisher}from'./events.js';
import{redact}from'./logger.js';
import{AppError}from'./errors.js';
import type{ConfigSchema,Scope,ConfigValues}from'./config.js';
/** The subset of a `pg` client these stores need. Pass a dedicated connection, not a Pool. */
export interface Sql{query(text:string,params?:unknown[]):Promise<{rows:any[];rowCount:number|null}>}
export async function inTenant<T>(db:Sql,tenantId:string,work:()=>Promise<T>):Promise<T>{
  await db.query('BEGIN');
  try{await db.query("SELECT set_config('app.tenant_id',$1,true)",[tenantId]);const result=await work();await db.query('COMMIT');return result}
  catch(error){await db.query('ROLLBACK');throw error}
}
export const membershipStore=(db:Sql):MembershipStore=>({load:(identityId,tenantId,companyId,branchId)=>inTenant(db,tenantId,async()=>{
  const ok=await db.query(`SELECT 1 FROM "TenantIdentity" t WHERE t."identityId"=$1 AND t."tenantId"=$2 AND t.status='ACTIVE'
    AND ($3::uuid IS NULL OR EXISTS(SELECT 1 FROM "Organization" o WHERE o.id=$3 AND o."tenantId"=$2 AND o.status='ACTIVE'))
    AND ($4::uuid IS NULL OR EXISTS(SELECT 1 FROM "BusinessUnit" b WHERE b.id=$4 AND b."organizationId"=$3 AND b."tenantId"=$2 AND b.status='ACTIVE'))`,[identityId,tenantId,companyId,branchId]);
  if(!ok.rowCount)return null;
  const rows=await db.query(`SELECT DISTINCT p.key FROM "IdentityRole" ir JOIN "RolePermission" rp ON rp."roleId"=ir."roleId" JOIN "Permission" p ON p.id=rp."permissionId" WHERE ir."identityId"=$1 AND ir."tenantId"=$2 AND (ir."companyId" IS NULL OR ir."companyId"=$3) AND (ir."branchId" IS NULL OR ir."branchId"=$4)`,[identityId,tenantId,companyId,branchId]);
  return{permissions:rows.rows.map(r=>r.key)};
})});
/** Call inside inTenant so the audit row commits or rolls back with the change it describes. */
export async function recordAudit(db:Sql,entry:{action:string;resourceType:string;resourceId:string;outcome:'SUCCESS'|'DENIED'|'FAILURE';metadata?:Record<string,unknown>}){
  const c=currentContext();
  await db.query(`INSERT INTO "AuditEvent"(id,"tenantId","companyId","actorId",action,"resourceType","resourceId","correlationId",outcome,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [crypto.randomUUID(),c.tenantId,c.companyId,c.userId,entry.action,entry.resourceType,entry.resourceId,c.correlationId,entry.outcome,JSON.stringify(redact(entry.metadata??{}))]);
}
/** Transactional outbox: call inside inTenant. Delivery to a queue is a separate step. */
export const outboxPublisher=(db:Sql):EventPublisher=>({async publish(e:DomainEvent){
  if(e.tenantId!==currentContext().tenantId)throw new AppError('TENANT_ISOLATION','Event tenant mismatch');
  const r=await db.query(`INSERT INTO "OutboxEvent"(id,"tenantId","companyId","eventType","eventVersion","correlationId","dedupeKey","aggregateType","aggregateId",payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT("tenantId","dedupeKey") DO NOTHING`,
    [e.id,e.tenantId,e.companyId,e.type,e.version,e.correlationId,e.dedupeKey,e.aggregateType,e.aggregateId,JSON.stringify(e.payload)]);
  return r.rowCount?'accepted':'duplicate';
}});
const scopeId=(scope:Scope)=>{const c=currentContext();const id=scope==='tenant'?c.tenantId:scope==='company'?c.companyId:scope==='branch'?c.branchId:null;if(!id)throw new AppError('VALIDATION',`No ${scope} selected`);return id};
/** Versioned tenant, company and branch settings with history. Platform and environment layers come from deployment. */
export function configStore(db:Sql,schema:ConfigSchema){return{
  async set(key:string,scope:Scope,value:unknown,expectedVersion:number){
    const c=currentContext();
    if(!c.permissions.has('config.write'))throw new AppError('FORBIDDEN','Permission denied');
    schema.validate(key,scope,value);const id=scopeId(scope);
    return inTenant(db,c.tenantId,async()=>{
      const r=expectedVersion===0
        ?await db.query(`INSERT INTO "ConfigEntry"("tenantId",scope,"scopeId",key,value,version) VALUES($1,$2,$3,$4,$5,1) ON CONFLICT DO NOTHING RETURNING version`,[c.tenantId,scope,id,key,JSON.stringify(value)])
        :await db.query(`UPDATE "ConfigEntry" SET value=$5,version=version+1 WHERE "tenantId"=$1 AND scope=$2 AND "scopeId"=$3 AND key=$4 AND version=$6 RETURNING version`,[c.tenantId,scope,id,key,JSON.stringify(value),expectedVersion]);
      if(!r.rowCount)throw new AppError('CONFLICT','Setting was changed by someone else');
      const version=r.rows[0].version as number;
      await db.query(`INSERT INTO "ConfigHistory"(id,"tenantId",scope,"scopeId",key,value,version,"actorId") VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[crypto.randomUUID(),c.tenantId,scope,id,key,JSON.stringify(value),version,c.userId]);
      await recordAudit(db,{action:'config.set',resourceType:'config',resourceId:key,outcome:'SUCCESS',metadata:{scope,version}});
      return version;
    });
  },
  async load():Promise<ConfigValues>{
    const c=currentContext(),out:ConfigValues={};
    const r=await inTenant(db,c.tenantId,()=>db.query(`SELECT scope,key,value FROM "ConfigEntry" WHERE "tenantId"=$1 AND ((scope='tenant') OR (scope='company' AND "scopeId"=$2) OR (scope='branch' AND "scopeId"=$3))`,[c.tenantId,c.companyId,c.branchId]));
    for(const row of r.rows)(out[row.scope as Scope]??={})[row.key]=row.value;
    return out;
  }}}
