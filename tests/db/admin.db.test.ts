import test from'node:test';import assert from'node:assert/strict';import pg from'pg';import{randomUUID}from'node:crypto';
import*as admin from'../../packages/identity/src/admin.js';
import{setMemberStatus,listMembers}from'../../packages/identity/src/service.js';
import{buildContext,membershipStore}from'../../packages/core/src/index.js';
const url=(k:string)=>{const v=process.env[k];if(!v)throw new Error(`${k} is required`);return v};
test('organization administration on real PostgreSQL',async t=>{
  const db=new pg.Client(url('DATABASE_URL')),app=new pg.Client(url('APP_DATABASE_URL'));
  await Promise.all([db.connect(),app.connect()]);t.after(()=>Promise.all([db.end(),app.end()]));
  const tenant=randomUUID(),other=randomUUID(),ownerRole=randomUUID(),foreignRole=randomUUID(),owner=randomUUID(),staff=randomUUID();
  for(const id of[tenant,other])await db.query(`INSERT INTO "Tenant"(id,name,"updatedAt") VALUES($1,'T',now())`,[id]);
  await db.query(`INSERT INTO "Role"(id,"tenantId",name) VALUES($1,$2,'Owner'),($3,$4,'Foreign')`,[ownerRole,tenant,foreignRole,other]);
  await db.query('INSERT INTO "RolePermission" SELECT $1,id FROM "Permission"',[ownerRole]);
  for(const id of[owner,staff]){await db.query(`INSERT INTO "Identity"(id,email,"updatedAt") VALUES($1,$2,now())`,[id,`${id}@example.test`]);await db.query('INSERT INTO "TenantIdentity"("tenantId","identityId") VALUES($1,$2)',[tenant,id])}
  await db.query('INSERT INTO "IdentityRole"("tenantId","identityId","roleId") VALUES($1,$2,$3)',[tenant,owner,ownerRole]);
  const ctx=(id:string,companyId:string|null=null)=>buildContext({identityId:id},{tenantId:tenant,companyId},membershipStore(app),randomUUID());
  const code=(c:string)=>(e:any)=>e.code===c||assert.fail(`${e.code}: ${e.message}`);
  const boss=await ctx(owner);
  const north=await admin.createUnit(app,boss,{name:'North',code:'n'}),south=await admin.createUnit(app,boss,{name:'South',code:'s'});
  const branch=await admin.createUnit(app,boss,{name:'Depot',code:'d',companyId:south});
  await t.test('duplicate codes conflict',async()=>{await assert.rejects(admin.createUnit(app,boss,{name:'Again',code:'N'}),code('CONFLICT'))});
  const manager=await admin.saveRole(app,boss,null,{name:'Manager',permissions:['users.read','users.manage','roles.manage','config.write','org.manage']});
  await admin.changeMemberRole(app,boss,staff,{action:'add',roleId:manager,companyId:north});
  await t.test('a company-scoped administrator has no organization-wide powers',async()=>{
    const scoped=await ctx(staff,north);
    await assert.rejects(setMemberStatus(app,scoped,owner,'SUSPENDED'),code('FORBIDDEN'));
    await assert.rejects(admin.saveRole(app,scoped,null,{name:'X',permissions:[]}),code('FORBIDDEN'));
    await assert.rejects(admin.changeMemberRole(app,scoped,staff,{action:'add',roleId:manager}),code('FORBIDDEN'));
    await assert.rejects(admin.createUnit(app,scoped,{name:'X',code:'X'}),code('FORBIDDEN'));
    assert.deepEqual((await listMembers(app,scoped)).map(m=>m.id),[staff]);
    assert.deepEqual((await admin.listCompanies(app,scoped)).companies.map(c=>c.id),[north]);
  });
  await t.test('a branch must belong to the named company',async()=>{
    await assert.rejects(admin.changeMemberRole(app,boss,staff,{action:'add',roleId:manager,companyId:north,branchId:branch}),code('VALIDATION'));
  });
  await t.test('nobody can grant permissions they lack or touch another tenant',async()=>{
    await admin.changeMemberRole(app,boss,staff,{action:'add',roleId:manager});
    const m=await ctx(staff);
    await assert.rejects(admin.saveRole(app,m,null,{name:'Escalate',permissions:['users.invite']}),code('FORBIDDEN'));
    await assert.rejects(admin.changeMemberRole(app,m,staff,{action:'add',roleId:ownerRole}),code('FORBIDDEN'));
    await assert.rejects(admin.deleteRole(app,m,ownerRole),code('FORBIDDEN'));
    await assert.rejects(admin.deleteRole(app,boss,foreignRole),code('NOT_FOUND'));
    await assert.rejects(admin.deleteRole(app,boss,manager),code('CONFLICT'));
    await admin.changeMemberRole(app,boss,staff,{action:'remove',roleId:manager});
  });
  await t.test('the last administrator cannot be removed; ownership can be handed over',async()=>{
    await assert.rejects(admin.changeMemberRole(app,boss,owner,{action:'remove',roleId:ownerRole}),code('CONFLICT'));
    await assert.rejects(admin.saveRole(app,boss,ownerRole,{name:'Owner',permissions:['users.read']}),code('CONFLICT'));
    await admin.changeMemberRole(app,boss,staff,{action:'add',roleId:ownerRole});
    await admin.changeMemberRole(app,boss,owner,{action:'remove',roleId:ownerRole});
    assert.equal((await ctx(owner)).permissions.size,0);
  });
  await t.test('invitations are listed and revoked once',async()=>{
    const id=randomUUID();
    await db.query(`INSERT INTO "Invitation"(id,"tenantId",email,"tokenHash","roleId","invitedBy","expiresAt") VALUES($1,$2,'p@example.test',$3,$4,$5,now()+interval '1 day')`,[id,tenant,randomUUID(),manager,staff]);
    const s=await ctx(staff);
    assert.equal((await admin.listInvitations(app,s)).length,1);
    await admin.revokeInvitation(app,s,id);
    assert.equal((await admin.listInvitations(app,s)).length,0);
    await assert.rejects(admin.revokeInvitation(app,s,id),code('NOT_FOUND'));
  });
});
