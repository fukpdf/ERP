import React,{useEffect,useState,type FormEvent,type ReactNode}from'react';
import{AppShell,AuthCard,Button,Card,Input,Select,Badge}from'../../../packages/ui/src/index.js';
export async function api(path:string,body?:unknown,tenant?:string){
  const r=await fetch(path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json'}),...(tenant?{'x-tenant-selection':tenant}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw new Error(data?.error?.message??data?.message??(r.status===429?'Too many attempts. Wait a minute and try again.':'Request failed'));
  return data;
}
const field=(e:FormEvent<HTMLFormElement>,n:string)=>String(new FormData(e.currentTarget).get(n)??'');
function useAction(){
  const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  const run=async(work:()=>Promise<string|void>)=>{setBusy(true);setMessage('');try{setMessage(await work()||'');setFailed(false)}catch(e){setMessage((e as Error).message);setFailed(true)}finally{setBusy(false)}};
  const note=<p role={failed?'alert':'status'} className={failed?'error':''}>{message}</p>;
  return{busy,run,note};
}
function Form({submit,label,children}:{submit:(e:FormEvent<HTMLFormElement>)=>Promise<string|void>;label:string;children:ReactNode}){
  const{busy,run,note}=useAction();
  return<form onSubmit={e=>{e.preventDefault();const form={currentTarget:e.currentTarget,preventDefault(){}} as FormEvent<HTMLFormElement>;void run(()=>submit(form))}}>{children}<Button type="submit" loading={busy}>{label}</Button>{note}</form>;
}
const go=(hash:string)=>{location.hash=hash};
const password=(name:string,label:string,auto='current-password')=><Input name={name} label={label} type="password" autoComplete={auto} minLength={auto==='new-password'?12:undefined} required/>;
export function SignIn(){
  const[step,setStep]=useState<'password'|'code'>('password'),[recovery,setRecovery]=useState(false);
  if(step==='code')return<AuthCard title="Two-factor check" blurb="One more step to keep your account safe."><Form key={String(recovery)} label="Verify" submit={async e=>{await api(`/api/auth/two-factor/verify-${recovery?'backup-code':'totp'}`,{code:field(e,'code').trim()});go('/account')}}>
    <Input name="code" label={recovery?'Recovery code':'Authenticator code'} autoComplete="one-time-code" required/></Form><p><Button variant="secondary" onClick={()=>setRecovery(!recovery)}>{recovery?'Use authenticator code':'Use a recovery code'}</Button></p></AuthCard>;
  return<AuthCard title="Sign in" blurb="Your business, in one place."><Form label="Sign in" submit={async e=>{const r=await api('/api/auth/sign-in/email',{email:field(e,'email'),password:field(e,'password')});if(r?.twoFactorRedirect)setStep('code');else go('/account')}}>
    <Input name="email" label="Email" type="email" autoComplete="username" required/>{password('password','Password')}</Form><p><a href="#/forgot">Forgot password?</a> · Accounts are created by invitation.</p></AuthCard>;
}
export function Forgot(){return<AuthCard title="Reset password" blurb="We will send a link if the account exists."><Form label="Send link" submit={async e=>{await api('/api/auth/request-password-reset',{email:field(e,'email')});return'If that account exists, a reset link has been sent.'}}><Input name="email" label="Email" type="email" required/></Form><p><a href="#/sign-in">Back to sign in</a></p></AuthCard>}
export function Reset({token}:{token:string}){return<AuthCard title="Choose a new password" blurb="All other sessions will be signed out."><Form label="Save password" submit={async e=>{await api('/api/auth/reset-password',{token,newPassword:field(e,'password')});go('/sign-in')}}>{password('password','New password (12+ characters)','new-password')}</Form></AuthCard>}
export function Invite({tenantId,token}:{tenantId:string;token:string}){return<AuthCard title="Accept invitation" blurb="Set up your account."><Form label="Join" submit={async e=>{await api('/api/v1/invitations/accept',{tenantId,token,name:field(e,'name'),password:field(e,'password')});go('/sign-in')}}>
  <Input name="name" label="Your name" autoComplete="name" required/>{password('password','Password (12+ characters)','new-password')}</Form></AuthCard>}
const entries=[{label:'Account security',path:'/account'},{label:'People',path:'/people'}];
export function Workspace({path}:{path:string}){
  const[me,setMe]=useState<any>(null),[tenant,setTenant]=useState(''),[sessions,setSessions]=useState<any[]>([]),[events,setEvents]=useState<any[]>([]);
  const load=async()=>{try{const m=await api('/api/v1/me');setMe(m);setTenant(t=>t||m.organizations[0]?.id||'');setSessions(await api('/api/auth/list-sessions'));setEvents((await api('/api/v1/me/security-events')).events)}catch{go('/sign-in')}};
  useEffect(()=>{void load()},[path]);
  if(!me)return<p role="status" className="page">Loading…</p>;
  const signOut=async()=>{await api('/api/auth/sign-out',{});go('/sign-in')};
  return<AppShell entries={entries} current={path} title={path==='/people'?'People':'Account security'}>
    <div className="row"><Select label="Organization" value={tenant} onChange={e=>setTenant(e.target.value)} options={me.organizations.map((o:any)=>({value:o.id,label:o.name}))}/><Button variant="secondary" onClick={signOut}>Sign out</Button></div>
    {path==='/people'?<People key={tenant} tenant={tenant}/>:<div className="grid"><Security enabled={me.twoFactorEnabled} reload={load}/>
      <Card title="Active sessions"><ul>{sessions.map(s=><li key={s.id}>{s.userAgent||'Unknown device'} · {new Date(s.createdAt).toLocaleString()}</li>)}</ul><Button variant="secondary" onClick={async()=>{await api('/api/auth/revoke-other-sessions',{});await load()}}>Sign out other devices</Button></Card>
      <Card title="Change password"><Form label="Change password" submit={async e=>{await api('/api/auth/change-password',{currentPassword:field(e,'current'),newPassword:field(e,'next'),revokeOtherSessions:true});return'Password changed.'}}>{password('current','Current password')}{password('next','New password','new-password')}</Form></Card>
      <Card title="Recent activity"><ul>{events.slice(0,8).map((v,i)=><li key={i}>{v.event} · {new Date(v.occurredAt).toLocaleString()}</li>)}</ul></Card></div>}
  </AppShell>;
}
function Security({enabled,reload}:{enabled:boolean;reload:()=>Promise<void>}){
  const[setup,setSetup]=useState<{totpURI:string;backupCodes:string[]}|null>(null);
  return<Card title="Two-factor authentication"><p><Badge>{enabled?'On':'Off'}</Badge></p>
    {setup?<><p>Add this key to your authenticator app:</p><p><code data-testid="totp">{new URL(setup.totpURI).searchParams.get('secret')}</code></p><p>Recovery codes, shown once. Store them safely:</p><ul>{setup.backupCodes.map(c=><li key={c}><code>{c}</code></li>)}</ul>
      <Form label="Confirm" submit={async e=>{await api('/api/auth/two-factor/verify-totp',{code:field(e,'code')});setSetup(null);await reload()}}><Input name="code" label="Code from the app" autoComplete="one-time-code" required/></Form></>
    :enabled?<><Form label="New recovery codes" submit={async e=>{const r=await api('/api/auth/two-factor/generate-backup-codes',{password:field(e,'password')});return`New codes: ${r.backupCodes.join('  ')}`}}>{password('password','Password')}</Form><Form label="Turn off" submit={async e=>{await api('/api/auth/two-factor/disable',{password:field(e,'password')});await reload()}}>{password('password','Password to turn off')}</Form></>
    :<Form label="Set up" submit={async e=>{setSetup(await api('/api/auth/two-factor/enable',{password:field(e,'password')}))}}>{password('password','Password')}</Form>}</Card>;
}
function People({tenant}:{tenant:string}){
  const[data,setData]=useState<{members:any[];roles:any[]}|null>(null),{run,note}=useAction();
  const load=async()=>setData(await api('/api/v1/members',undefined,tenant));
  useEffect(()=>{void run(load)},[tenant]);
  if(!data)return note;
  return<div className="grid"><Card title="Members">{data.members.map(m=><div className="row" key={m.id}><span>{m.email} <Badge>{m.status}</Badge> {m.roles.join(', ')}</span><Button variant="secondary" onClick={()=>run(async()=>{await api(`/api/v1/members/${m.id}/status`,{status:m.status==='ACTIVE'?'SUSPENDED':'ACTIVE'},tenant);await load()})}>{m.status==='ACTIVE'?'Suspend':'Activate'}</Button></div>)}{note}</Card>
    <Card title="Invite someone"><Form label="Send invitation" submit={async e=>{await api('/api/v1/invitations',{email:field(e,'email'),roleId:field(e,'role')},tenant);return'Invitation sent.'}}><Input name="email" label="Email" type="email" required/><Select name="role" label="Role" options={data.roles.map(r=>({value:r.id,label:r.name}))}/></Form></Card>
    <Card title="Organization policy"><div className="row"><Button onClick={()=>run(async()=>{await api('/api/v1/security-policy',{mfaRequired:true},tenant);return'Two-factor is now required.'})}>Require two-factor</Button><Button variant="secondary" onClick={()=>run(async()=>{await api('/api/v1/security-policy',{mfaRequired:false},tenant);return'Two-factor is now optional.'})}>Make optional</Button></div></Card></div>;
}
