import test from'node:test';import assert from'node:assert/strict';
import{handle,type Deps}from'../../apps/worker/src/app.js';
import{createLogger,relayOutbox,tenantObjectKey}from'./src/index.js';
const T='11111111-1111-4111-8111-111111111111';
const deps=(over:Partial<Deps>={}):Deps=>({environment:'local',authenticator:{authenticate:async()=>null},members:async()=>({store:{load:async()=>null},close:async()=>{}}),checks:{database:async()=>{}},logger:createLogger(()=>{}),...over});
const call=(path:string,d=deps(),headers:Record<string,string>={})=>handle(new Request(`http://x${path}`,{headers}),d);
test('health endpoints and security headers',async()=>{
  const live=await call('/health/live');assert.equal(live.status,200);assert.equal(live.headers.get('x-content-type-options'),'nosniff');
  assert.equal((await call('/health/ready',deps({checks:{database:async()=>{throw new Error('down')}}}))).status,503);
});
test('protected route is deny by default, even with a tenant header',async()=>{
  assert.equal((await call('/api/v1/modules',deps(),{'x-tenant-selection':T})).status,401);
});
test('authenticated non-member is forbidden and permission is enforced',async()=>{
  const auth={authenticate:async()=>({identityId:T})};
  assert.equal((await call('/api/v1/modules',deps({authenticator:auth}),{'x-tenant-selection':T})).status,403);
  const member=(permissions:string[])=>deps({authenticator:auth,members:async()=>({store:{load:async()=>({permissions})},close:async()=>{}})});
  assert.equal((await call('/api/v1/modules',member([]),{'x-tenant-selection':T})).status,403);
  assert.equal((await call('/api/v1/modules',member(['platform.modules.read']),{'x-tenant-selection':T})).status,200);
});
test('bad environment and unknown route do not leak detail',async()=>{
  const r=await call('/health/live',deps({environment:'oops'}));assert.equal(r.status,500);assert.doesNotMatch(await r.text(),/APP_ENV/);
  assert.equal((await call('/nope')).status,404);
});
test('object keys stay inside the tenant prefix',()=>{assert.equal(tenantObjectKey(T,'a/b.pdf'),`tenants/${T}/a/b.pdf`);assert.throws(()=>tenantObjectKey(T,'../x'))});
test('outbox row is marked published only after the queue accepts it',async()=>{
  const sql:string[]=[];const db={query:async(s:string,p?:unknown[])=>{sql.push(s+String(p??''));return{rows:s.startsWith('SELECT id')?[{id:'ok'},{id:'bad'}]:[],rowCount:0}}};
  assert.equal(await relayOutbox(db,{send:async(m:any)=>{if(m.id==='bad')throw new Error('queue down')}},T),1);
  assert(sql.some(s=>s.includes('publishedAt"=now()')&&s.endsWith('ok')));assert(!sql.some(s=>s.includes('publishedAt"=now()')&&s.endsWith('bad')));
});
