import{AsyncLocalStorage}from'node:async_hooks';
import{AppError}from'./errors.js';
export interface RequestContext{readonly userId:string;readonly tenantId:string;readonly companyId:string|null;readonly branchId:string|null;readonly permissions:ReadonlySet<string>;readonly correlationId:string}
export interface Principal{identityId:string}
/** Implemented by Phase 2 authentication. Returns null unless the session is verified and active. */
export interface Authenticator{authenticate(request:Request):Promise<Principal|null>}
export interface MembershipStore{load(identityId:string,tenantId:string,companyId:string|null,branchId:string|null):Promise<{permissions:string[]}|null>}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid=(v:unknown):v is string=>typeof v==='string'&&UUID.test(v);
/**
 * The selection is only a request. It becomes context after the store confirms
 * that this identity belongs to the tenant and that company and branch belong to it.
 */
export async function buildContext(principal:Principal|null,selection:{tenantId?:string|null;companyId?:string|null;branchId?:string|null},store:MembershipStore,correlationId:string):Promise<RequestContext>{
  if(!principal)throw new AppError('UNAUTHENTICATED','Authentication required');
  const{tenantId,companyId=null,branchId=null}=selection;
  if(!isUuid(principal.identityId)||!isUuid(tenantId)||(companyId!==null&&!isUuid(companyId))||(branchId!==null&&(!isUuid(branchId)||companyId===null)))throw new AppError('VALIDATION','Invalid tenant, company or branch selection');
  const membership=await store.load(principal.identityId,tenantId,companyId,branchId);
  if(!membership)throw new AppError('TENANT_ISOLATION','Not a member of the requested organization');
  return Object.freeze({userId:principal.identityId,tenantId,companyId,branchId,permissions:new Set(membership.permissions),correlationId});
}
const storage=new AsyncLocalStorage<RequestContext>();
export const runWithContext=<T>(context:RequestContext,work:()=>T):T=>storage.run(context,work);
export function currentContext():RequestContext{const c=storage.getStore();if(!c)throw new AppError('TENANT_ISOLATION','No request context');return c}
export function requirePermission(permission:string){if(!currentContext().permissions.has(permission))throw new AppError('FORBIDDEN','Permission denied')}
