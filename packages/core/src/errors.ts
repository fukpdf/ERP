export type ErrorCode='VALIDATION'|'UNAUTHENTICATED'|'FORBIDDEN'|'TENANT_ISOLATION'|'NOT_FOUND'|'CONFLICT'|'DATABASE'|'EXTERNAL'|'INTERNAL';
const STATUS:Record<ErrorCode,number>={VALIDATION:400,UNAUTHENTICATED:401,FORBIDDEN:403,TENANT_ISOLATION:403,NOT_FOUND:404,CONFLICT:409,DATABASE:503,EXTERNAL:502,INTERNAL:500};
const HIDDEN:ErrorCode[]=['DATABASE','EXTERNAL','INTERNAL','TENANT_ISOLATION'];
export class AppError extends Error{
  constructor(readonly code:ErrorCode,message:string,options?:{cause?:unknown}){super(message,options)}
  get status(){return STATUS[this.code]}
}
/** Public shape of any error. Internal detail is never included. */
export function toPublicError(error:unknown,correlationId:string){
  const e=error instanceof AppError?error:new AppError('INTERNAL','Unexpected error',{cause:error});
  const code=e.code==='TENANT_ISOLATION'?'FORBIDDEN':e.code;
  return{status:e.status,body:{error:{code,message:HIDDEN.includes(e.code)?'The request could not be completed':e.message,correlationId}}};
}
