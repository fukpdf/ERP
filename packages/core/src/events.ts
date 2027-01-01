import{currentContext}from'./context.js';
import{AppError}from'./errors.js';
export interface DomainEvent<T=unknown>{id:string;type:string;version:number;occurredAt:string;owner:string;tenantId:string;companyId:string|null;correlationId:string;dedupeKey:string;aggregateType:string;aggregateId:string;payload:T}
/** "Accepted" means durably stored, not delivered to a consumer. */
export interface EventPublisher{publish(event:DomainEvent):Promise<'accepted'|'duplicate'>}
export function createEvent<T>(input:{type:string;version?:number;dedupeKey:string;aggregateType:string;aggregateId:string;payload:T}):DomainEvent<T>{
  const context=currentContext();
  const match=/^([a-z][a-z0-9-]*)\.[a-z][a-z0-9.-]*$/.exec(input.type);
  if(!match||!input.dedupeKey||!input.aggregateId)throw new AppError('VALIDATION','Invalid event');
  return{id:crypto.randomUUID(),occurredAt:new Date().toISOString(),version:input.version??1,owner:match[1],tenantId:context.tenantId,companyId:context.companyId,correlationId:context.correlationId,type:input.type,dedupeKey:input.dedupeKey,aggregateType:input.aggregateType,aggregateId:input.aggregateId,payload:input.payload};
}
export type Handler=(event:DomainEvent)=>Promise<void>;
export interface Inbox{seen(id:string):Promise<boolean>;mark(id:string):Promise<void>}
/** Safe under redelivery. A failed handler leaves the event unmarked so it is retried. */
export const idempotent=(inbox:Inbox,handler:Handler):Handler=>async event=>{if(await inbox.seen(event.id))return;await handler(event);await inbox.mark(event.id)};
