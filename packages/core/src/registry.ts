import{AppError}from'./errors.js';
export type ModuleState='REGISTERED'|'DISABLED'|'ENABLED'|'INITIALIZING'|'ACTIVE'|'FAILED'|'UPDATING';
export interface ModuleManifest{
  id:string;name:string;version:string;description:string;
  dependencies?:Record<string,string>;permissions?:string[];
  routes?:{method:string;path:string;permission:string}[];
  navigation?:{label:string;path:string;permission:string}[];
  database?:{migrations:string[];tables:string[]};configKeys?:string[];
  initialize?:()=>void|Promise<void>;
}
const SEMVER=/^(\d+)\.(\d+)\.(\d+)$/;
function parts(v:string){const m=SEMVER.exec(v);if(!m)throw new AppError('VALIDATION',`Invalid version "${v}"`);return m.slice(1).map(Number) as [number,number,number]}
/** Supports exact "1.2.3", ">=1.2.3" and caret "^1.2.3". */
export function satisfies(version:string,range:string):boolean{
  const op=range.startsWith('^')?'^':range.startsWith('>=')?'>=':'';
  const a=parts(version),b=parts(range.slice(op.length));
  const cmp=a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
  if(!op)return cmp===0;
  if(op==='>=')return cmp>=0;
  if(cmp<0)return false;
  return b[0]>0?a[0]===b[0]:b[1]>0?a[0]===0&&a[1]===b[1]:cmp===0;
}
/**
 * Process-wide catalogue and lifecycle of installed modules.
 * Per-tenant availability is decided separately by entitlements.
 */
export class ModuleRegistry{
  private modules=new Map<string,{manifest:ModuleManifest;state:ModuleState;failure?:string}>();
  register(manifest:ModuleManifest){
    if(!/^[a-z][a-z0-9-]*$/.test(manifest.id))throw new AppError('VALIDATION','Invalid module id');
    parts(manifest.version);
    for(const range of Object.values(manifest.dependencies??{}))satisfies('0.0.0',range);
    if(this.modules.has(manifest.id))throw new AppError('CONFLICT',`Module ${manifest.id} already registered`);
    for(const r of[...(manifest.routes??[]),...(manifest.navigation??[])])
      if(!manifest.permissions?.includes(r.permission))throw new AppError('VALIDATION',`Undeclared permission ${r.permission}`);
    this.modules.set(manifest.id,{manifest,state:'REGISTERED'});
  }
  private get(id:string){const m=this.modules.get(id);if(!m)throw new AppError('NOT_FOUND',`Unknown module ${id}`);return m}
  state(id:string){return this.get(id).state}
  list(){return[...this.modules.values()].map(({manifest,state,failure})=>({id:manifest.id,name:manifest.name,version:manifest.version,state,failure}))}
  /** Dependencies first. Throws on missing, incompatible or circular dependencies. */
  resolve(id:string):string[]{
    const order:string[]=[],stack:string[]=[];
    const visit=(current:string)=>{
      if(order.includes(current))return;
      if(stack.includes(current))throw new AppError('CONFLICT',`Circular dependency: ${[...stack,current].join(' -> ')}`);
      stack.push(current);
      for(const[dep,range]of Object.entries(this.get(current).manifest.dependencies??{})){
        const target=this.modules.get(dep);
        if(!target)throw new AppError('CONFLICT',`${current} needs missing module ${dep}`);
        if(!satisfies(target.manifest.version,range))throw new AppError('CONFLICT',`${current} needs ${dep} ${range}, found ${target.manifest.version}`);
        visit(dep);
      }
      stack.pop();order.push(current);
    };
    visit(id);return order;
  }
  async activate(id:string){
    for(const current of this.resolve(id)){
      const m=this.get(current);
      if(m.state==='ACTIVE')continue;
      if(m.state==='INITIALIZING'||m.state==='UPDATING')throw new AppError('CONFLICT',`${current} is ${m.state}`);
      m.state='ENABLED';m.state='INITIALIZING';m.failure=undefined;
      try{await m.manifest.initialize?.();m.state='ACTIVE'}
      catch(error){m.state='FAILED';m.failure=error instanceof Error?error.name:'Error';throw new AppError('INTERNAL',`Module ${current} failed to initialize`,{cause:error})}
    }
  }
  dependants(id:string){return[...this.modules.values()].filter(m=>m.manifest.dependencies?.[id]&&['ENABLED','INITIALIZING','ACTIVE','UPDATING'].includes(m.state)).map(m=>m.manifest.id)}
  deactivate(id:string){
    const m=this.get(id),users=this.dependants(id);
    if(users.length)throw new AppError('CONFLICT',`${id} is required by ${users.join(', ')}`);
    if(m.state==='INITIALIZING')throw new AppError('CONFLICT',`${id} is initializing`);
    m.state='DISABLED';
  }
}
