import{AppError}from'./errors.js';
export class ServiceContainer{
  private factories=new Map<string,(c:ServiceContainer)=>unknown>();private instances=new Map<string,unknown>();private resolving:string[]=[];
  register<T>(name:string,factory:(c:ServiceContainer)=>T){if(this.factories.has(name))throw new AppError('CONFLICT',`Service ${name} exists`);this.factories.set(name,factory)}
  get<T>(name:string):T{
    if(this.instances.has(name))return this.instances.get(name) as T;
    const f=this.factories.get(name);if(!f)throw new AppError('INTERNAL',`Unknown service ${name}`);
    if(this.resolving.includes(name))throw new AppError('INTERNAL',`Circular service: ${[...this.resolving,name].join(' -> ')}`);
    this.resolving.push(name);
    try{const v=f(this);this.instances.set(name,v);return v as T}finally{this.resolving.pop()}
  }
}
export const ENVIRONMENTS=['local','development','staging','production'] as const;
export type Environment=typeof ENVIRONMENTS[number];
export function parseEnvironment(value:unknown):Environment{if(!ENVIRONMENTS.includes(value as Environment))throw new AppError('INTERNAL','APP_ENV is missing or invalid');return value as Environment}
export type Check=()=>Promise<void>;
export async function health(checks:Record<string,Check>,timeoutMs=2000){
  const results=await Promise.all(Object.entries(checks).map(async([name,check])=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{await Promise.race([check(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),timeoutMs)})]);return[name,'up'] as const}
    catch{return[name,'down'] as const}finally{clearTimeout(timer)}
  }));
  return{ok:results.every(([,s])=>s==='up'),checks:Object.fromEntries(results)};
}
