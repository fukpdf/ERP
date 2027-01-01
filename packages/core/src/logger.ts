const SENSITIVE=/pass(word)?|secret|token|api[-_]?key|authorization|cookie|credential|connectionstring|database_url/i;
export function redact(value:unknown,depth=0):unknown{
  if(depth>6)return'[truncated]';
  if(value instanceof Error)return{name:value.name,message:redact(value.message,depth+1)};
  if(typeof value==='string')return value.replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi,'$1[redacted]@').replace(/Bearer\s+\S+/gi,'Bearer [redacted]');
  if(Array.isArray(value))return value.map(v=>redact(v,depth+1));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,SENSITIVE.test(k)?'[redacted]':redact(v,depth+1)]));
  return value;
}
export type Level='info'|'warn'|'error';
export interface Logger{log(level:Level,event:string,fields?:Record<string,unknown>):void}
export function createLogger(write:(line:string)=>void=line=>console.log(line),base:Record<string,unknown>={}):Logger{
  return{log(level,event,fields={}){write(JSON.stringify({...(redact({...base,...fields}) as object),level,event,time:new Date().toISOString()}))}};
}
