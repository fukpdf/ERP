import{isUuid}from'./context.js';
import{inTenant,type Sql}from'./stores.js';
import{AppError}from'./errors.js';
/** R2 keys are always tenant-prefixed; callers cannot traverse out of the prefix. */
export function tenantObjectKey(tenantId:string,path:string){
  if(!isUuid(tenantId)||!path||path.startsWith('/')||path.split('/').some(p=>p==='..'||p===''))throw new AppError('VALIDATION','Invalid object path');
  return`tenants/${tenantId}/${path}`;
}
export interface QueueSender{send(message:unknown):Promise<unknown>}
/**
 * Delivers outbox rows of one tenant. A row is marked published only after the queue accepts it,
 * so a crash can redeliver: consumers must use idempotent().
 */
export async function relayOutbox(db:Sql,queue:QueueSender,tenantId:string,limit=50){
  return inTenant(db,tenantId,async()=>{
    const r=await db.query(`SELECT id,"tenantId","companyId","eventType","eventVersion","correlationId","aggregateType","aggregateId",payload,"occurredAt" FROM "OutboxEvent" WHERE "publishedAt" IS NULL ORDER BY "occurredAt" LIMIT $1 FOR UPDATE SKIP LOCKED`,[limit]);
    let sent=0;
    for(const row of r.rows){
      try{await queue.send(row)}catch{await db.query(`UPDATE "OutboxEvent" SET attempts=attempts+1 WHERE id=$1`,[row.id]);continue}
      await db.query(`UPDATE "OutboxEvent" SET "publishedAt"=now(),attempts=attempts+1 WHERE id=$1`,[row.id]);sent++;
    }
    return sent;
  });
}
