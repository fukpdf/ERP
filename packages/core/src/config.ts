import{AppError}from'./errors.js';
export const SCOPES=['platform','environment','tenant','company','branch'] as const;
export type Scope=typeof SCOPES[number];
export interface ConfigDefinition{key:string;type:'string'|'number'|'boolean';default:string|number|boolean;scopes:Scope[];public?:boolean;validate?:(v:unknown)=>boolean}
export type ConfigValues=Partial<Record<Scope,Record<string,unknown>>>;
const SECRETISH=/secret|password|token|api[-_.]?key|private[-_.]?key|credential/i;
/** Module settings use namespaced keys ("sales.approval.limit"). Secrets belong in the platform secret store. */
export class ConfigSchema{
  private defs=new Map<string,ConfigDefinition>();
  define(def:ConfigDefinition){
    if(!/^[a-z0-9-]+(\.[a-z0-9_-]+)+$/i.test(def.key))throw new AppError('VALIDATION',`Invalid key ${def.key}`);
    if(SECRETISH.test(def.key))throw new AppError('VALIDATION',`Secrets cannot be configuration: ${def.key}`);
    if(this.defs.has(def.key))throw new AppError('CONFLICT',`Duplicate key ${def.key}`);
    this.check(def,def.default);this.defs.set(def.key,def);return this;
  }
  private check(def:ConfigDefinition,value:unknown){
    if(typeof value!==def.type||(def.type==='number'&&!Number.isFinite(value))||(def.validate&&!def.validate(value)))throw new AppError('VALIDATION',`Invalid value for ${def.key}`);
  }
  validate(key:string,scope:Scope,value:unknown){
    const def=this.defs.get(key);if(!def)throw new AppError('VALIDATION',`Unknown key ${key}`);
    if(!def.scopes.includes(scope))throw new AppError('VALIDATION',`${key} cannot be set at ${scope} scope`);
    this.check(def,value);return def;
  }
  /** Later scopes override earlier ones: platform < environment < tenant < company < branch. */
  resolve(key:string,values:ConfigValues){
    const def=this.defs.get(key);if(!def)throw new AppError('NOT_FOUND',`Unknown key ${key}`);
    let value:unknown=def.default,source:Scope|'default'='default';
    for(const scope of SCOPES){
      const layer=values[scope];
      if(layer&&Object.hasOwn(layer,key)&&def.scopes.includes(scope)){this.check(def,layer[key]);value=layer[key];source=scope}
    }
    return{value,source};
  }
  publicView(values:ConfigValues){return Object.fromEntries([...this.defs.values()].filter(d=>d.public).map(d=>[d.key,this.resolve(d.key,values).value]))}
}
