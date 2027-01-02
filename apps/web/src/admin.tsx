import React,{useEffect,useState}from'react';
import{Button,Card,Input,Select,Checkbox,Badge}from'../../../packages/ui/src/index.js';
import{api,field,useAction,Form,type Scope}from'./account.js';
export interface Units{tenantWide:boolean;companies:{id:string;name:string;code:string;status:string;wholeCompany:boolean;branches:{id:string;name:string;code:string;status:string}[]}[]}
const NONE:Units={tenantWide:true,companies:[]};
/** Company and branch switching. The server re-checks every selection. */
export function useUnits(tenant:string){
  const[state,setState]=useState({tenant:'',units:NONE,company:'',branch:''});
  const reloadUnits=async()=>{if(!tenant)return;const units:Units=await api('/api/v1/companies',undefined,{tenant});
    setState(s=>{const same=s.tenant===tenant;let company=same?s.company:'',branch=same?s.branch:'';
      let c=units.companies.find(x=>x.id===company&&x.status==='ACTIVE');
      if(!c&&!units.tenantWide)c=units.companies.find(x=>x.status==='ACTIVE');
      company=c?.id??'';
      if(!c?.branches.some(b=>b.id===branch&&b.status==='ACTIVE'))branch=c&&!c.wholeCompany?c.branches.find(b=>b.status==='ACTIVE')?.id??'':'';
      return{tenant,units,company,branch}})};
  useEffect(()=>{void reloadUnits().catch(()=>setState({tenant,units:NONE,company:'',branch:''}))},[tenant]);
  const current=state.tenant===tenant,units=current?state.units:NONE,company=current?state.company:'',branch=current?state.branch:'';
  const selected=units.companies.find(c=>c.id===company);
  const picker=units.companies.length?<>
    <Select label="Company" value={company} onChange={e=>setState(s=>({...s,company:e.target.value,branch:units.companies.find(c=>c.id===e.target.value&&!c.wholeCompany)?.branches[0]?.id??''}))} options={[...(units.tenantWide?[{value:'',label:'All companies'}]:[]),...units.companies.filter(c=>c.status==='ACTIVE').map(c=>({value:c.id,label:c.name}))]}/>
    {selected&&<Select label="Branch" value={branch} onChange={e=>setState(s=>({...s,branch:e.target.value}))} options={[...(selected.wholeCompany?[{value:'',label:'All branches'}]:[]),...selected.branches.filter(b=>b.status==='ACTIVE').map(b=>({value:b.id,label:b.name}))]}/>}
  </>:null;
  return{scope:{tenant,company,branch} as Scope,units,picker,reloadUnits};
}
const placeName=(units:Units,companyId:string|null,branchId:string|null)=>{const c=units.companies.find(x=>x.id===companyId);return!companyId?'All companies':`${c?.name??'Company'}${branchId?` / ${c?.branches.find(b=>b.id===branchId)?.name??'Branch'}`:''}`};
const places=(units:Units)=>[{value:':',label:'All companies'},...units.companies.filter(c=>c.status==='ACTIVE').flatMap(c=>[{value:`${c.id}:`,label:c.name},...c.branches.filter(b=>b.status==='ACTIVE').map(b=>({value:`${c.id}:${b.id}`,label:`${c.name} / ${b.name}`}))])];
export function People({scope,units}:{scope:Scope;units:Units}){
  const[data,setData]=useState<any>(null),{run,note}=useAction();
  const load=async()=>{
    const{permissions}=await api('/api/v1/context',undefined,scope),can=(p:string)=>permissions.includes(p),wide=!scope.company;
    const members=await api('/api/v1/members',undefined,scope);
    const invitations=can('users.invite')?(await api('/api/v1/invitations',undefined,scope)).invitations:null;
    const catalog=wide&&can('roles.manage')?await api('/api/v1/roles',undefined,scope):null;
    setData({...members,invitations,catalog,can,wide});
  };
  useEffect(()=>{if(scope.tenant)void run(load)},[]);
  if(!data)return note;
  const act=(path:string,body:unknown,done='')=>run(async()=>{await api(path,body,scope);await load();return done});
  return<div className="grid">
    <Card title="Members">{data.members.map((m:any)=><div key={m.id}><div className="row"><span>{m.email} <Badge>{m.status}</Badge></span>
        {data.wide&&data.can('users.manage')&&<Button variant="secondary" onClick={()=>act(`/api/v1/members/${m.id}/status`,{status:m.status==='ACTIVE'?'SUSPENDED':'ACTIVE'})}>{m.status==='ACTIVE'?'Suspend':'Activate'}</Button>}</div>
      <ul>{m.assignments.map((a:any)=><li key={`${a.roleId}${a.companyId}${a.branchId}`}>{a.name} · {placeName(units,a.companyId,a.branchId)} {data.catalog&&<Button variant="secondary" aria-label={`Remove ${a.name} from ${m.email}`} onClick={()=>act(`/api/v1/members/${m.id}/roles`,{...a,action:'remove'},'Role removed.')}>Remove</Button>}</li>)}</ul></div>)}{note}</Card>
    {data.catalog&&<Card title="Assign a role"><Form label="Assign" submit={async e=>{const[companyId,branchId]=field(e,'place').split(':');await api(`/api/v1/members/${field(e,'member')}/roles`,{action:'add',roleId:field(e,'role'),companyId,branchId},scope);await load();return'Role assigned.'}}>
      <Select name="member" label="Member" options={data.members.map((m:any)=>({value:m.id,label:m.email}))}/><Select name="role" label="Role to assign" options={data.catalog.roles.map((r:any)=>({value:r.id,label:r.name}))}/><Select name="place" label="Where" options={places(units)}/></Form></Card>}
    {data.invitations&&<Card title="Invite someone"><Form label="Send invitation" submit={async e=>{await api('/api/v1/invitations',{email:field(e,'email'),roleId:field(e,'role')},scope);await load();return'Invitation sent.'}}><Input name="email" label="Email" type="email" required/><Select name="role" label="Role" options={data.roles.map((r:any)=>({value:r.id,label:r.name}))}/></Form></Card>}
    {data.invitations&&<Card title="Pending invitations">{data.invitations.length?data.invitations.map((i:any)=><div className="row" key={i.id}><span>{i.email} · {i.role} · expires {new Date(i.expiresAt).toLocaleString()}</span><Button variant="secondary" aria-label={`Revoke invitation for ${i.email}`} onClick={()=>act(`/api/v1/invitations/${i.id}/revoke`,{},'Invitation revoked.')}>Revoke</Button></div>):<p>None.</p>}</Card>}
    {data.catalog&&<Roles catalog={data.catalog} scope={scope} reload={load} can={data.can}/>}
    {data.wide&&data.can('config.write')&&<Card title="Organization policy"><div className="row"><Button onClick={()=>act('/api/v1/security-policy',{mfaRequired:true},'Two-factor is now required.')}>Require two-factor</Button><Button variant="secondary" onClick={()=>act('/api/v1/security-policy',{mfaRequired:false},'Two-factor is now optional.')}>Make optional</Button></div></Card>}
  </div>;
}
function Roles({catalog,scope,reload,can}:{catalog:{roles:any[];permissions:string[]};scope:Scope;reload:()=>Promise<void>;can:(p:string)=>boolean}){
  const[id,setId]=useState(''),[name,setName]=useState(''),[keys,setKeys]=useState<string[]>([]),{run,note,busy}=useAction();
  const pick=(next:string)=>{const r=catalog.roles.find(x=>x.id===next);setId(next);setName(r?.name??'');setKeys(r?.permissions??[])};
  return<Card title="Role editor"><Select label="Edit role" value={id} onChange={e=>pick(e.target.value)} options={[{value:'',label:'New role'},...catalog.roles.map(r=>({value:r.id,label:r.name}))]}/>
    <Input label="Role name" value={name} maxLength={100} onChange={e=>setName(e.target.value)}/>
    <fieldset><legend>Permissions</legend>{catalog.permissions.map(p=><Checkbox key={p} label={p} disabled={!can(p)} checked={keys.includes(p)} onChange={e=>setKeys(e.target.checked?[...keys,p]:keys.filter(k=>k!==p))}/>)}</fieldset>
    <div className="row"><Button loading={busy} onClick={()=>run(async()=>{await api(`/api/v1/roles${id?`/${id}`:''}`,{name,permissions:keys},scope);pick('');await reload();return'Role saved.'})}>Save role</Button>
      {id&&<Button variant="secondary" onClick={()=>run(async()=>{await api(`/api/v1/roles/${id}/delete`,{},scope);pick('');await reload();return'Role deleted.'})}>Delete role</Button>}</div>{note}</Card>;
}
export function Companies({scope,units,reload}:{scope:Scope;units:Units;reload:()=>Promise<void>}){
  const{run,note}=useAction(),tenant={tenant:scope.tenant};
  const[manage,setManage]=useState(false);
  useEffect(()=>{if(scope.tenant)void api('/api/v1/context',undefined,tenant).then(r=>setManage(r.permissions.includes('org.manage'))).catch(()=>setManage(false))},[]);
  const toggle=(kind:string,u:{id:string;status:string;name:string})=>manage&&<Button variant="secondary" aria-label={`${u.status==='ACTIVE'?'Deactivate':'Activate'} ${u.name}`} onClick={()=>run(async()=>{await api(`/api/v1/${kind}/${u.id}`,{status:u.status==='ACTIVE'?'INACTIVE':'ACTIVE'},tenant);await reload()})}>{u.status==='ACTIVE'?'Deactivate':'Activate'}</Button>;
  const add=(companyId?:string)=><Form label={companyId?'Add branch':'Add company'} submit={async e=>{await api('/api/v1/companies',{name:field(e,'name'),code:field(e,'code'),companyId},tenant);await reload();return'Added.'}}><Input name="name" label={companyId?'Branch name':'Company name'} required/><Input name="code" label={companyId?'Branch code':'Company code'} maxLength={20} required/></Form>;
  return<div className="grid">{units.companies.map(c=><Card key={c.id} title={`${c.name} (${c.code})`}><div className="row"><Badge>{c.status}</Badge>{toggle('companies',c)}</div>
      <ul>{c.branches.map(b=><li key={b.id}>{b.name} ({b.code}) <Badge>{b.status}</Badge> {toggle('branches',b)}</li>)}</ul>{manage&&c.status==='ACTIVE'&&add(c.id)}</Card>)}
    {manage&&<Card title="New company">{add()}</Card>}{!manage&&!units.companies.length&&<p>No companies yet.</p>}{note}</div>;
}
