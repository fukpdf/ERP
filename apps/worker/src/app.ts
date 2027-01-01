import{AppError,toPublicError,createLogger,health,parseEnvironment,buildContext,runWithContext,requirePermission,ModuleRegistry,isUuid,type Authenticator,type MembershipStore,type Logger,type Check}from'../../../packages/core/src/index.js';
export const registry=new ModuleRegistry();
registry.register({id:'platform-core',name:'Platform core',version:'0.1.0',description:'Runtime, registry, configuration, events and audit',permissions:['platform.modules.read'],routes:[{method:'GET',path:'/api/v1/modules',permission:'platform.modules.read'}]});
export interface Deps{environment:string;authenticator:Authenticator;members:()=>Promise<{store:MembershipStore;close:()=>Promise<void>}>;checks:Record<string,Check>;logger?:Logger}
const HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'strict-transport-security':'max-age=31536000; includeSubDomains'};
export async function handle(request:Request,deps:Deps):Promise<Response>{
  const logger=deps.logger??createLogger();
  const incoming=request.headers.get('x-correlation-id');
  const correlationId=isUuid(incoming)?incoming:crypto.randomUUID();
  const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{...HEADERS,'x-correlation-id':correlationId}});
  const path=new URL(request.url).pathname;
  try{
    const environment=parseEnvironment(deps.environment);
    if(request.method==='GET'&&path==='/health/live')return reply(200,{status:'up',environment});
    if(request.method==='GET'&&path==='/health/ready'){const h=await health(deps.checks);return reply(h.ok?200:503,h)}
    if(request.method==='GET'&&path==='/api/v1/modules'){
      const principal=await deps.authenticator.authenticate(request);
      if(!principal)throw new AppError('UNAUTHENTICATED','Authentication required');
      const members=await deps.members();
      try{
        // Headers only express which organization is wanted; membership is verified server-side.
        const context=await buildContext(principal,{tenantId:request.headers.get('x-tenant-selection')},members.store,correlationId);
        return runWithContext(context,()=>{requirePermission('platform.modules.read');return reply(200,{modules:registry.list()})});
      }finally{await members.close()}
    }
    throw new AppError('NOT_FOUND','Not found');
  }catch(error){
    const out=toPublicError(error,correlationId);
    logger.log(out.status>=500?'error':'warn','request.failed',{correlationId,path,status:out.status,error});
    return reply(out.status,out.body);
  }
}
