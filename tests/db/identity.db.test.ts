import test from'node:test';import assert from'node:assert/strict';import pg from'pg';import{execFileSync}from'node:child_process';import{createHmac}from'node:crypto';
import{createAuth,handleApi,hashPassword,verifyPassword,type Mail}from'../../packages/identity/src/index.js';
import{createLogger}from'../../packages/core/src/index.js';
const BASE='http://localhost:8787',PASSWORD=['correct','horse','battery','staple'].join('-'),WRONG=['wrong','pass','phrase','123'].join('-');
const url=(k:string)=>{const v=process.env[k];if(!v)throw new Error(`${k} is required`);return v};
function totp(uri:string){
  const b32=new URL(uri).searchParams.get('secret')!,A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits=[...b32].map(c=>A.indexOf(c).toString(2).padStart(5,'0')).join('');const key=Buffer.from(bits.match(/.{8}/g)!.map(b=>parseInt(b,2)));
  const msg=Buffer.alloc(8);msg.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',key).update(msg).digest(),o=h[19]&15;
  return String((h.readUInt32BE(o)&0x7fffffff)%1e6).padStart(6,'0');
}
test('password hashing',async()=>{const h=await hashPassword(PASSWORD);assert(!h.includes(PASSWORD));assert(await verifyPassword({hash:h,password:PASSWORD}));assert(!await verifyPassword({hash:h,password:PASSWORD+'x'}));assert.notEqual(h,await hashPassword(PASSWORD))});
test('identity flows on real PostgreSQL',async t=>{
  const admin=new pg.Client(url('DATABASE_URL')),app=new pg.Client(url('APP_DATABASE_URL')),authDb=new pg.Client(url('AUTH_DATABASE_URL')),pool=new pg.Pool({connectionString:url('AUTH_DATABASE_URL')});
  await Promise.all([admin.connect(),app.connect(),authDb.connect()]);t.after(()=>Promise.all([admin.end(),app.end(),authDb.end(),pool.end()]));
  await admin.query('DELETE FROM auth."rateLimit"');
  const mails:Mail[]=[],mailer={send:async(m:Mail)=>{mails.push(m)}};
  const auth=createAuth({pool,secret:crypto.randomUUID()+crypto.randomUUID(),baseURL:BASE,mailer});
  const deps={auth,app,authDb,mailer,baseURL:BASE},quiet=createLogger(()=>{});
  let ip=1;
  const client=()=>{const jar=new Map<string,string>(),addr=`10.0.${Math.floor(ip/250)}.${ip++%250}`;return async(path:string,body?:unknown,headers:Record<string,string>={})=>{
    const r=await handleApi(new Request(BASE+path,{method:body===undefined?'GET':'POST',headers:{origin:BASE,'cf-connecting-ip':addr,cookie:[...jar].map(([k,v])=>`${k}=${v}`).join('; '),...(body===undefined?{}:{'content-type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body)}),deps,quiet);
    for(const c of r.headers.getSetCookie()){const[kv]=c.split(';'),i=kv.indexOf('=');/max-age=0/i.test(c)?jar.delete(kv.slice(0,i)):jar.set(kv.slice(0,i),kv.slice(i+1))}
    return{status:r.status,cookies:r.headers.getSetCookie(),body:await r.json().catch(()=>null) as any};
  }};
  const run=Date.now(),ownerMail=`owner${run}@example.test`,staffMail=`staff${run}@example.test`;
  const bootstrap=(mail:string,name:string)=>new URL(execFileSync('node',['tools/bootstrap-owner.mjs',mail,name],{env:{...process.env,APP_URL:BASE}}).toString().trim().replace('/#/','/'));
  const link=bootstrap(ownerMail,'Alpha'),tenantId=link.searchParams.get('tenant')!,token=link.searchParams.get('token')!;
  const other=bootstrap(`rival${run}@example.test`,'Beta').searchParams.get('tenant')!;
  const owner=client(),sel={'x-tenant-selection':tenantId};
  await t.test('public registration is closed',async()=>assert.equal((await owner('/api/auth/sign-up/email',{email:'x@example.test',password:PASSWORD,name:'x'})).status,403));
  await t.test('invitation is single use and rejects bad tokens and weak passwords',async()=>{
    assert.equal((await owner('/api/v1/invitations/accept',{tenantId,token:'z'.repeat(43),name:'O',password:PASSWORD})).status,404);
    assert.equal((await owner('/api/v1/invitations/accept',{tenantId:other,token,name:'O',password:PASSWORD})).status,404);
    assert.equal((await owner('/api/v1/invitations/accept',{tenantId,token,name:'O',password:'short'})).status,400);
    assert.equal((await owner('/api/v1/invitations/accept',{tenantId,token,name:'Owner',password:PASSWORD})).status,200);
    assert.equal((await owner('/api/v1/invitations/accept',{tenantId,token,name:'Owner',password:PASSWORD})).status,404);
  });
  await t.test('sign in sets an HttpOnly cookie and records the attempt',async()=>{
    assert.equal((await owner('/api/v1/me')).status,401);
    assert.equal((await owner('/api/auth/sign-in/email',{email:ownerMail,password:WRONG})).status,401);
    const r=await owner('/api/auth/sign-in/email',{email:ownerMail,password:PASSWORD});assert.equal(r.status,200);assert.match(r.cookies.join(),/HttpOnly/i);assert.match(r.cookies.join(),/SameSite=Lax/i);
    const me=await owner('/api/v1/me');assert.deepEqual(me.body.organizations.map((o:any)=>o.name),['Alpha']);
    const ev=(await owner('/api/v1/me/security-events')).body.events.map((e:any)=>e.event);assert(ev.includes('login.failed')&&ev.includes('login.success'));
  });
  await t.test('cross-tenant selection and cross-site writes are refused',async()=>{
    assert.equal((await owner('/api/v1/members',undefined,{'x-tenant-selection':other})).status,403);
    assert.equal((await owner('/api/v1/invitations',{email:'a@b.co'},{...sel,origin:'https://evil.example'})).status,403);
  });
  const viewer=crypto.randomUUID();
  await admin.query(`INSERT INTO "Role"(id,"tenantId",name) VALUES($1,$2,'Viewer')`,[viewer,tenantId]);
  await admin.query(`INSERT INTO "RolePermission" SELECT $1,id FROM "Permission" WHERE key IN ('users.read','users.invite')`,[viewer]);
  const ownerRole=(await admin.query(`SELECT id FROM "Role" WHERE "tenantId"=$1 AND name='Owner'`,[tenantId])).rows[0].id;
  const staff=client();let staffId='';
  await t.test('invited staff joins with only the invited role',async()=>{
    assert.equal((await owner('/api/v1/invitations',{email:staffMail,roleId:viewer},sel)).status,201);
    const u=new URL(mails.at(-1)!.url.replace('/#/','/'));
    assert.equal((await staff('/api/v1/invitations/accept',{tenantId,token:u.searchParams.get('token'),name:'Staff',password:PASSWORD})).status,200);
    assert.equal((await staff('/api/auth/sign-in/email',{email:staffMail,password:PASSWORD})).status,200);
    const m=await staff('/api/v1/members',undefined,sel);assert.equal(m.status,200);staffId=m.body.members.find((x:any)=>x.email===staffMail).id;
  });
  await t.test('privilege escalation is blocked',async()=>{
    assert.equal((await staff('/api/v1/invitations',{email:'friend@example.test',roleId:ownerRole},sel)).status,403);
    const ownerId=(await owner('/api/v1/members',undefined,sel)).body.members.find((x:any)=>x.email===ownerMail).id;
    assert.equal((await staff(`/api/v1/members/${ownerId}/status`,{status:'SUSPENDED'},sel)).status,403);
    assert.equal((await staff('/api/v1/security-policy',{mfaRequired:true},sel)).status,403);
  });
  await t.test('suspension takes effect on the next request',async()=>{
    assert.equal((await owner(`/api/v1/members/${staffId}/status`,{status:'SUSPENDED'},sel)).status,200);
    assert.equal((await staff('/api/v1/members',undefined,sel)).status,403);
    await owner(`/api/v1/members/${staffId}/status`,{status:'ACTIVE'},sel);
  });
  await t.test('password reset revokes existing sessions and the link is single use',async()=>{
    assert.equal((await client()('/api/auth/request-password-reset',{email:staffMail})).status,200);
    const resetToken=new URL(mails.findLast(m=>m.kind==='reset')!.url.replace('/#/','/')).searchParams.get('token');
    assert.equal((await client()('/api/auth/reset-password',{token:resetToken,newPassword:PASSWORD+'-new'})).status,200);
    assert.equal((await staff('/api/v1/me')).status,401);
    assert.notEqual((await client()('/api/auth/reset-password',{token:resetToken,newPassword:PASSWORD+'-again'})).status,200);
  });
  await t.test('TOTP, encrypted secrets, recovery code and enforced MFA',async()=>{
    assert.equal((await owner('/api/v1/security-policy',{mfaRequired:true},sel)).status,409);
    const en=await owner('/api/auth/two-factor/enable',{password:PASSWORD});assert.equal(en.status,200);
    assert.equal((await owner('/api/auth/two-factor/verify-totp',{code:totp(en.body.totpURI)})).status,200);
    const stored=(await authDb.query('SELECT secret,"backupCodes" FROM auth."twoFactor" t JOIN auth."user" u ON u.id=t."userId" WHERE u.email=$1',[ownerMail])).rows[0];
    assert(!stored.secret.includes(new URL(en.body.totpURI).searchParams.get('secret')!));assert(!stored.backupCodes.includes(en.body.backupCodes[0]));
    assert.equal((await owner('/api/v1/security-policy',{mfaRequired:true},sel)).status,200);
    const again=client(),first=await again('/api/auth/sign-in/email',{email:ownerMail,password:PASSWORD});
    assert.equal(first.body.twoFactorRedirect,true);assert.equal((await again('/api/v1/me')).status,401);
    assert.equal((await again('/api/auth/two-factor/verify-backup-code',{code:en.body.backupCodes[0]})).status,200);
    assert.equal((await again('/api/v1/me')).status,200);
    const reuse=client();await reuse('/api/auth/sign-in/email',{email:ownerMail,password:PASSWORD});
    assert.notEqual((await reuse('/api/auth/two-factor/verify-backup-code',{code:en.body.backupCodes[0]})).status,200);
    // The suspended-then-reactivated staff member has no second factor.
    const s=client();await s('/api/auth/sign-in/email',{email:staffMail,password:PASSWORD+'-new'});
    assert.equal((await s('/api/v1/members',undefined,sel)).status,403);
  });
  await t.test('sign out ends the session',async()=>{
    const s=client();await s('/api/auth/sign-in/email',{email:staffMail,password:PASSWORD+'-new'});assert.equal((await s('/api/v1/me')).status,200);
    assert.equal((await s('/api/auth/sign-out',{})).status,200);assert.equal((await s('/api/v1/me')).status,401);
  });
  await t.test('expired sessions are refused',async()=>{
    const s=client();await s('/api/auth/sign-in/email',{email:staffMail,password:PASSWORD+'-new'});
    await admin.query(`UPDATE auth.session SET "expiresAt"=now()-interval '1 minute' WHERE "userId"=$1`,[staffId]);assert.equal((await s('/api/v1/me')).status,401);
  });
  await t.test('rate limit and account lock',async()=>{
    const burst=client(),codes=[];for(let i=0;i<8;i++)codes.push((await burst('/api/auth/sign-in/email',{email:`nobody${run}@example.test`,password:WRONG})).status);
    assert(codes.includes(429),codes.join());
    for(let i=0;i<10;i++)await client()('/api/auth/sign-in/email',{email:staffMail,password:WRONG});
    assert.equal((await client()('/api/auth/sign-in/email',{email:staffMail,password:PASSWORD+'-new'})).status,401);
  });
  await t.test('database roles are separated',async()=>{
    await assert.rejects(app.query('SELECT * FROM auth.account'),/permission denied/);
    await assert.rejects(authDb.query('SELECT * FROM public."Tenant"'),/permission denied/);
    await assert.rejects(authDb.query('DELETE FROM auth.security_event'),/permission denied/);
  });
});
