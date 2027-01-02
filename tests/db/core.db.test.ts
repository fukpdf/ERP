import test from'node:test';import assert from'node:assert/strict';import pg from'pg';
import{buildContext,runWithContext,membershipStore,inTenant,recordAudit,outboxPublisher,createEvent,configStore,ConfigSchema}from'../../packages/core/src/index.js';
const admin=new pg.Client({connectionString:process.env.DATABASE_URL}),app=new pg.Client({connectionString:process.env.APP_DATABASE_URL});
const[A,B,U,V,R,P,O,O2]=Array.from({length:8},()=>crypto.randomUUID());
const q=(s:string,p:unknown[]=[])=>admin.query(s,p);
test('core stores on real PostgreSQL',async t=>{
  await admin.connect();await app.connect();
  t.after(async()=>{await admin.end();await app.end()});
  await q(`INSERT INTO "Tenant"(id,name,"updatedAt") VALUES($1,'A',now()),($2,'B',now())`,[A,B]);
  await q(`INSERT INTO "Identity"(id,email,"updatedAt") VALUES($1,$3,now()),($2,$4,now())`,[U,V,`${U}@example.test`,`${V}@example.test`]);
  await q(`INSERT INTO "TenantIdentity"("tenantId","identityId") VALUES($1,$2),($3,$4)`,[A,U,B,V]);
  await q(`INSERT INTO "Role"(id,"tenantId",name) VALUES($1,$2,'admin')`,[R,A]);
  await q(`INSERT INTO "Permission"(id,key) VALUES($1,'config.write') ON CONFLICT(key) DO NOTHING`,[P]);
  await q(`INSERT INTO "RolePermission" SELECT $1,id FROM "Permission" WHERE key='config.write'`,[R]);
  await q(`INSERT INTO "IdentityRole"("tenantId","identityId","roleId") VALUES($1,$2,$3)`,[A,U,R]);
  await q(`INSERT INTO "Organization"(id,"tenantId",name,code) VALUES($1,$2,'A Co','A'),($3,$4,'B Co','B')`,[O,A,O2,B]);
  const members=membershipStore(app);
  const ctx=await buildContext({identityId:U},{tenantId:A,companyId:O},members,'db-1');
  await t.test('permissions come from the database',()=>assert.deepEqual([...ctx.permissions],['config.write']));
  await t.test('foreign tenant and foreign company are rejected',async()=>{
    await assert.rejects(buildContext({identityId:U},{tenantId:B},members,'x'),/Not a member/);
    await assert.rejects(buildContext({identityId:U},{tenantId:A,companyId:O2},members,'x'),/Not a member/);
  });
  const schema=new ConfigSchema().define({key:'ui.page_size',type:'number',default:25,scopes:['tenant','company']});
  await t.test('config versioning, history and audit',async()=>runWithContext(ctx,async()=>{
    const s=configStore(app,schema);
    assert.equal(await s.set('ui.page_size','tenant',50,0),1);assert.equal(await s.set('ui.page_size','company',10,0),1);
    await assert.rejects(s.set('ui.page_size','tenant',60,0),/changed/);assert.equal(await s.set('ui.page_size','tenant',60,1),2);
    assert.equal(schema.resolve('ui.page_size',await s.load()).value,10);
    const n=await inTenant(app,A,()=>app.query(`SELECT count(*)::int n FROM "AuditEvent" WHERE action='config.set'`));assert.equal(n.rows[0].n,3);
  }));
  await t.test('outbox is idempotent and rolls back with its transaction',async()=>runWithContext(ctx,async()=>{
    const out=outboxPublisher(app),e=createEvent({type:'core.test.done',dedupeKey:'d1',aggregateType:'t',aggregateId:'1',payload:{}});
    assert.equal(await inTenant(app,A,()=>out.publish(e)),'accepted');assert.equal(await inTenant(app,A,()=>out.publish({...e,id:crypto.randomUUID()})),'duplicate');
    await assert.rejects(inTenant(app,A,async()=>{await recordAudit(app,{action:'rolled.back',resourceType:'t',resourceId:'1',outcome:'FAILURE'});throw new Error('abort')}));
    const n=await inTenant(app,A,()=>app.query(`SELECT count(*)::int n FROM "AuditEvent" WHERE action='rolled.back'`));assert.equal(n.rows[0].n,0);
  }));
  await t.test('RLS hides tenant A from tenant B',async()=>{
    for(const table of['AuditEvent','OutboxEvent','ConfigEntry','ConfigHistory','IdentityRole']){
      const r=await inTenant(app,B,()=>app.query(`SELECT count(*)::int n FROM "${table}" WHERE "tenantId"=$1`,[A]));assert.equal(r.rows[0].n,0,table);
    }
    await assert.rejects(inTenant(app,B,()=>app.query(`INSERT INTO "ConfigEntry" VALUES($1,'tenant',$1,'ui.x','1',1)`,[A])),/row-level security/);
  });
  await t.test('audit is append-only and permission catalogue is read-only',async()=>{
    await assert.rejects(inTenant(app,A,()=>app.query(`DELETE FROM "AuditEvent"`)),/permission denied/);
    await assert.rejects(q(`UPDATE "AuditEvent" SET action='x' WHERE "tenantId"=$1`,[A]),/append-only/);
    await assert.rejects(app.query(`INSERT INTO "Permission"(id,key) VALUES(gen_random_uuid(),'evil.all')`),/permission denied/);
  });
});
