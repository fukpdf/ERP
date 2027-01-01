import test from'node:test';import assert from'node:assert/strict';
import{AppError,toPublicError,redact,createLogger,ModuleRegistry,satisfies,ConfigSchema,buildContext,runWithContext,currentContext,requirePermission,createEvent,idempotent,ServiceContainer,health,parseEnvironment,type ModuleManifest,type MembershipStore}from'./src/index.js';
const m=(id:string,extra:Partial<ModuleManifest>={}):ModuleManifest=>({id,name:id,version:'1.2.0',description:id,...extra});
const T='11111111-1111-4111-8111-111111111111',U='22222222-2222-4222-8222-222222222222';
const store:MembershipStore={load:async(_i,t)=>t===T?{permissions:['x.read']}:null};
test('errors hide internal detail',()=>{
  const r=toPublicError(new Error('password=hunter2 at db.ts'),'c1');
  assert.equal(r.status,500);assert.doesNotMatch(JSON.stringify(r.body),/hunter2|db\.ts/);
  assert.equal(toPublicError(new AppError('TENANT_ISOLATION','tenant 5'),'c').body.error.code,'FORBIDDEN');
});
test('logger redacts secrets and connection strings',()=>{
  const lines:string[]=[];createLogger(l=>lines.push(l)).log('error','x',{password:'p1',nested:{apiKey:'k1'},url:'postgres://u:pw1@h/db',error:new Error('Bearer abc123')});
  assert.doesNotMatch(lines[0],/p1|k1|pw1|abc123/);assert.deepEqual(redact({ok:1}),{ok:1});
});
test('version ranges',()=>{assert(satisfies('1.4.0','^1.2.0'));assert(!satisfies('2.0.0','^1.2.0'));assert(!satisfies('0.3.0','^0.2.0'));assert(satisfies('3.0.0','>=1.0.0'))});
test('registry activates dependencies first and protects dependants',async()=>{
  const r=new ModuleRegistry(),seen:string[]=[];
  r.register(m('base',{initialize:()=>{seen.push('base')}}));r.register(m('sales',{dependencies:{base:'^1.0.0'},initialize:()=>{seen.push('sales')}}));
  await r.activate('sales');assert.deepEqual(seen,['base','sales']);assert.equal(r.state('base'),'ACTIVE');
  assert.throws(()=>r.deactivate('base'),/required by sales/);r.deactivate('sales');r.deactivate('base');assert.equal(r.state('base'),'DISABLED');
});
test('registry rejects missing, incompatible, circular, duplicate and undeclared',async()=>{
  const r=new ModuleRegistry();
  r.register(m('a',{dependencies:{b:'^1.0.0'}}));r.register(m('b',{dependencies:{a:'^1.0.0'}}));r.register(m('c',{dependencies:{zz:'1.0.0'}}));r.register(m('d',{dependencies:{c:'^2.0.0'}}));
  await assert.rejects(r.activate('a'),/Circular/);await assert.rejects(r.activate('c'),/missing/);await assert.rejects(r.activate('d'),/found 1.2.0/);
  assert.throws(()=>r.register(m('a')),/already/);assert.throws(()=>r.register(m('e',{navigation:[{label:'E',path:'/e',permission:'e.read'}]})),/Undeclared/);
});
test('failed initialization blocks dependants and can be retried',async()=>{
  const r=new ModuleRegistry();let fail=true;
  r.register(m('base',{initialize:()=>{if(fail)throw new Error('boom')}}));r.register(m('top',{dependencies:{base:'^1.0.0'}}));
  await assert.rejects(r.activate('top'));assert.equal(r.state('base'),'FAILED');assert.equal(r.state('top'),'REGISTERED');
  fail=false;await r.activate('top');assert.equal(r.state('top'),'ACTIVE');
});
test('configuration precedence, scopes, validation and secrets',()=>{
  const s=new ConfigSchema().define({key:'ui.page_size',type:'number',default:25,scopes:['tenant','branch'],public:true}).define({key:'core.internal',type:'string',default:'x',scopes:['platform']});
  assert.deepEqual(s.resolve('ui.page_size',{tenant:{'ui.page_size':50},branch:{'ui.page_size':10}}),{value:10,source:'branch'});
  assert.equal(s.resolve('ui.page_size',{company:{'ui.page_size':99}}).value,25);
  assert.throws(()=>s.validate('ui.page_size','tenant','9'));assert.throws(()=>s.validate('ui.page_size','company',9));
  assert.throws(()=>s.define({key:'mail.api_key',type:'string',default:'',scopes:['tenant']}),/Secrets/);
  assert.deepEqual(s.publicView({}),{'ui.page_size':25});
});
test('context needs authentication, membership and valid ids',async()=>{
  await assert.rejects(buildContext(null,{tenantId:T},store,'c'),/Authentication/);
  await assert.rejects(buildContext({identityId:U},{tenantId:'1 OR 1=1'},store,'c'),/Invalid/);
  await assert.rejects(buildContext({identityId:U},{tenantId:U},store,'c'),/Not a member/);
  await assert.rejects(buildContext({identityId:U},{tenantId:T,branchId:U},store,'c'),/Invalid/);
});
test('context propagates, isolates concurrent work and stamps events',async()=>{
  const a=await buildContext({identityId:U},{tenantId:T},store,'a'),b={...a,correlationId:'b'};
  const run=(c:typeof a)=>runWithContext(c,async()=>{await new Promise(r=>setTimeout(r,5));return currentContext().correlationId});
  assert.deepEqual(await Promise.all([run(a),run(b)]),['a','b']);assert.throws(currentContext,/No request context/);
  runWithContext(a,()=>{requirePermission('x.read');assert.throws(()=>requirePermission('x.write'));
    const e=createEvent({type:'sales.order.created',dedupeKey:'k',aggregateType:'order',aggregateId:'1',payload:{}});
    assert.equal(e.tenantId,T);assert.equal(e.owner,'sales');assert.equal(e.correlationId,'a')});
});
test('idempotent consumer retries failures and ignores redelivery',async()=>{
  const done=new Set<string>();let calls=0;
  const h=idempotent({seen:async i=>done.has(i),mark:async i=>{done.add(i)}},async()=>{if(++calls===1)throw new Error('x')});
  const e={id:'1'} as never;await assert.rejects(h(e));await h(e);await h(e);assert.equal(calls,2);
});
test('services, health and environment',async()=>{
  const c=new ServiceContainer();c.register('a',x=>x.get('b'));c.register('b',x=>x.get('a'));assert.throws(()=>c.get('a'),/Circular/);
  const h=await health({ok:async()=>{},bad:async()=>{throw new Error('secret')},slow:()=>new Promise(()=>{})},20);
  assert.deepEqual(h,{ok:false,checks:{ok:'up',bad:'down',slow:'down'}});assert.throws(()=>parseEnvironment('prod'));
});
