import{AppError,toPublicError,createLogger,buildContext,membershipStore,configStore,ConfigSchema,inTenant,runWithContext,requirePermission,isUuid,type Sql,type Logger}from'../../core/src/index.js';
import{authenticator,acceptInvitation,invite,listMembers,listRoles,setMemberStatus,myOrganizations,securityEvent,type Deps}from'./service.js';
import{requireTenantWide,roleCatalog,saveRole,deleteRole,changeMemberRole,listInvitations,revokeInvitation,listCompanies,createUnit,updateUnit}from'./admin.js';
export const policySchema=new ConfigSchema().define({key:'security.mfa_required',type:'boolean',default:false,scopes:['tenant']});
const LOCK_FAILURES=10,LOCK_MINUTES=15;
const SECURITY={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','strict-transport-security':'max-age=31536000; includeSubDomains'};
export async function handleApi(request:Request,d:Deps,logger:Logger=createLogger()):Promise<Response>{
  const url=new URL(request.url),path=url.pathname,correlationId=crypto.randomUUID(),ip=request.headers.get('cf-connecting-ip');
  const done=(r:Response)=>{const out=new Response(r.body,r);for(const[k,v]of Object.entries({...SECURITY,'x-correlation-id':correlationId}))out.headers.set(k,v);return out};
  const json=(status:number,body:unknown)=>done(new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}}));
  try{
    if(path.startsWith('/api/auth/')){
      if(path.startsWith('/api/auth/sign-up'))throw new AppError('FORBIDDEN','Registration is by invitation only');
      if(path!=='/api/auth/sign-in/email')return done(await d.auth.handler(request));
      const email=String(((await request.clone().json().catch(()=>({}))) as{email?:unknown}).email??'').toLowerCase();
      const user=(await d.authDb.query('SELECT id FROM auth."user" WHERE email=$1',[email])).rows[0];
      if(user){
        const f=await d.authDb.query(`SELECT count(*)::int n FROM auth.security_event WHERE "identityId"=$1 AND event='login.failed' AND "occurredAt">now()-make_interval(mins=>$2)`,[user.id,LOCK_MINUTES]);
        // Same answer as a wrong password, so a lock does not reveal that the account exists.
        if(f.rows[0].n>=LOCK_FAILURES)return json(401,{code:'INVALID_EMAIL_OR_PASSWORD',message:'Invalid email or password'});
      }
      const response=await d.auth.handler(request);
      await securityEvent(d.authDb,response.ok?'login.success':'login.failed',user?.id??null,ip,correlationId);
      return done(response);
    }
    const write=request.method!=='GET';
    // Cookie-authenticated writes must come from our own origin as JSON.
    if(write&&(request.headers.get('origin')!==new URL(d.baseURL).origin||!request.headers.get('content-type')?.startsWith('application/json')))throw new AppError('FORBIDDEN','Cross-site request rejected');
    const body=write?await request.json().catch(()=>{throw new AppError('VALIDATION','Invalid JSON')}) as Record<string,any>:{};
    const session=await d.auth.api.getSession({headers:request.headers});
    const principal=session?await authenticator(d).authenticate(request):null;
    if(write&&path==='/api/v1/invitations/accept'){await acceptInvitation(d,body as never,principal?.identityId??null);return json(200,{ok:true})}
    if(!principal||!session)throw new AppError('UNAUTHENTICATED','Authentication required');
    if(path==='/api/v1/me')return json(200,{email:session.user.email,name:session.user.name,twoFactorEnabled:!!session.user.twoFactorEnabled,organizations:await myOrganizations(d.app,principal.identityId)});
    if(path==='/api/v1/me/security-events')return json(200,{events:(await d.authDb.query('SELECT event,ip,"occurredAt" FROM auth.security_event WHERE "identityId"=$1 ORDER BY id DESC LIMIT 50',[principal.identityId])).rows});
    const h=request.headers,context=await buildContext(principal,{tenantId:h.get('x-tenant-selection'),companyId:h.get('x-company-selection'),branchId:h.get('x-branch-selection')},membershipStore(d.app),correlationId);
    const required=await inTenant(d.app,context.tenantId,async()=>(await d.app.query(`SELECT value FROM "ConfigEntry" WHERE scope='tenant' AND key='security.mfa_required'`)).rows[0]?.value===true);
    if(required&&!session.user.twoFactorEnabled)throw new AppError('FORBIDDEN','This organization requires two-factor authentication. Enable it in Account security.');
    if(path==='/api/v1/context')return json(200,{permissions:[...context.permissions]});
    if(path==='/api/v1/members'&&!write)return json(200,{members:await listMembers(d.app,context),roles:await listRoles(d.app,context)});
    if(path==='/api/v1/invitations'&&request.method==='POST'){await invite(d,context,body as never);return json(201,{ok:true})}
    const member=/^\/api\/v1\/members\/([^/]+)\/status$/.exec(path);
    if(member&&isUuid(member[1])&&request.method==='POST'){await setMemberStatus(d.app,context,member[1],body.status);return json(200,{ok:true})}
    if(path==='/api/v1/security-policy'&&request.method==='POST'){
      await runWithContext(context,async()=>{
        requirePermission('config.write');requireTenantWide();
        if(body.mfaRequired===true&&!session.user.twoFactorEnabled)throw new AppError('CONFLICT','Enable two-factor on your own account first');
        const current=(await inTenant(d.app,context.tenantId,()=>d.app.query(`SELECT version FROM "ConfigEntry" WHERE scope='tenant' AND key='security.mfa_required'`))).rows[0]?.version??0;
        await configStore(d.app as Sql,policySchema).set('security.mfa_required','tenant',body.mfaRequired,current);
      });
      return json(200,{ok:true});
    }
    const post=request.method==='POST',at=(pattern:RegExp)=>post?pattern.exec(path):null;let m:RegExpExecArray|null;
    if(path==='/api/v1/invitations'&&!write)return json(200,{invitations:await listInvitations(d.app,context)});
    if((m=at(/^\/api\/v1\/invitations\/([^/]+)\/revoke$/))&&isUuid(m[1])){await revokeInvitation(d.app,context,m[1]);return json(200,{ok:true})}
    if(path==='/api/v1/roles'&&!write)return json(200,await roleCatalog(d.app,context));
    if(path==='/api/v1/roles'&&post)return json(201,{id:await saveRole(d.app,context,null,body)});
    if((m=at(/^\/api\/v1\/roles\/([^/]+)$/))&&isUuid(m[1])){await saveRole(d.app,context,m[1],body);return json(200,{ok:true})}
    if((m=at(/^\/api\/v1\/roles\/([^/]+)\/delete$/))&&isUuid(m[1])){await deleteRole(d.app,context,m[1]);return json(200,{ok:true})}
    if((m=at(/^\/api\/v1\/members\/([^/]+)\/roles$/))&&isUuid(m[1])){await changeMemberRole(d.app,context,m[1],body);return json(200,{ok:true})}
    if(path==='/api/v1/companies'&&!write)return json(200,await listCompanies(d.app,context));
    if(path==='/api/v1/companies'&&post)return json(201,{id:await createUnit(d.app,context,body)});
    if((m=at(/^\/api\/v1\/(companies|branches)\/([^/]+)$/))&&isUuid(m[2])){await updateUnit(d.app,context,m[1] as 'companies'|'branches',m[2],body);return json(200,{ok:true})}
    throw new AppError('NOT_FOUND','Not found');
  }catch(error){
    const out=toPublicError(error,correlationId);
    logger.log(out.status>=500?'error':'warn','request.failed',{correlationId,path,status:out.status,error});
    return json(out.status,out.body);
  }
}
