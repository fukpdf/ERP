import React,{useEffect,useId,useRef,useState,type ReactNode,type ButtonHTMLAttributes,type InputHTMLAttributes,type TextareaHTMLAttributes,type SelectHTMLAttributes}from'react';
type Btn=ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary';loading?:boolean};
export function Button({variant='primary',loading,children,className='',disabled,type='button',...p}:Btn){
  const move=(e:React.PointerEvent<HTMLButtonElement>)=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--x',`${e.clientX-r.left}px`);e.currentTarget.style.setProperty('--y',`${e.clientY-r.top}px`)};
  return<button {...p} type={type} className={`btn ${variant} ${className}`} disabled={disabled||loading} aria-busy={loading||undefined} onPointerMove={move}>{loading&&<Spinner/>} {children}</button>;
}
export const IconButton=({label,children,...p}:Btn&{label:string})=><Button variant="secondary" {...p} className="icon" aria-label={label}>{children}</Button>;
function Field({label,error,children}:{label:string;error?:string;children:(a:{id:string;'aria-invalid'?:boolean;'aria-describedby'?:string})=>ReactNode}){
  const id=useId();
  return<div className="field"><span><label htmlFor={id}>{label}</label></span>{children({id,'aria-invalid':error?true:undefined,'aria-describedby':error?`${id}-e`:undefined})}{error&&<span className="error" id={`${id}-e`}>{error}</span>}</div>;
}
export const Input=({label,error,...p}:InputHTMLAttributes<HTMLInputElement>&{label:string;error?:string})=><Field label={label} error={error}>{a=><input {...p}{...a}/>}</Field>;
export const Textarea=({label,error,...p}:TextareaHTMLAttributes<HTMLTextAreaElement>&{label:string;error?:string})=><Field label={label} error={error}>{a=><textarea {...p}{...a}/>}</Field>;
export const Select=({label,error,options,...p}:SelectHTMLAttributes<HTMLSelectElement>&{label:string;error?:string;options:string[]})=><Field label={label} error={error}>{a=><select {...p}{...a}>{options.map(o=><option key={o}>{o}</option>)}</select>}</Field>;
const choice=(type:'checkbox'|'radio',role?:string)=>({label,...p}:InputHTMLAttributes<HTMLInputElement>&{label:string})=><label className="check"><input {...p} type={type} role={role}/>{label}</label>;
export const Checkbox=choice('checkbox'),Radio=choice('radio'),Toggle=choice('checkbox','switch');
export const Card=({title,children}:{title?:string;children:ReactNode})=><section className="card">{title&&<h2>{title}</h2>}{children}</section>;
export function Modal({open,onClose,title,children}:{open:boolean;onClose:()=>void;title:string;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null),id=useId();
  useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open)d.showModal();if(!open&&d.open)d.close()},[open]);
  return<dialog ref={ref} onClose={onClose} aria-labelledby={id}><h2 id={id}>{title}</h2>{children}<Button variant="secondary" onClick={onClose}>Close</Button></dialog>;
}
export function Dropdown({label,children}:{label:string;children:ReactNode}){
  return<details className="menu" onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus()}}}><summary className="btn secondary" style={{display:'inline-flex',alignItems:'center'}}>{label}</summary><div className="card">{children}</div></details>;
}
export function Tooltip({text,children}:{text:string;children:React.ReactElement<{'aria-describedby'?:string}>}){const id=useId();return<span className="tip">{React.cloneElement(children,{'aria-describedby':id})}<span role="tooltip" id={id}>{text}</span></span>}
export function Tabs({tabs}:{tabs:{label:string;content:ReactNode}[]}){
  const[i,setI]=useState(0),id=useId();
  const key=(e:React.KeyboardEvent)=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;const n=(i+d+tabs.length)%tabs.length;setI(n);(e.currentTarget.children[n] as HTMLElement).focus()};
  return<div><div role="tablist" onKeyDown={key}>{tabs.map((t,n)=><Button key={t.label} role="tab" id={`${id}${n}`} aria-selected={n===i} aria-controls={`${id}p`} tabIndex={n===i?0:-1} variant={n===i?'primary':'secondary'} onClick={()=>setI(n)}>{t.label}</Button>)}</div><div role="tabpanel" id={`${id}p`} aria-labelledby={`${id}${i}`}>{tabs[i].content}</div></div>;
}
export const Badge=({children}:{children:ReactNode})=><span className="badge">{children}</span>;
export const Toast=({message}:{message:string})=><div role="status" aria-live="polite">{message&&<div className="toast card">{message}</div>}</div>;
export const Spinner=()=><span className="spinner" aria-hidden="true"/>;
export const Progress=({label,value}:{label:string;value?:number})=><progress aria-label={label} max={100} value={value}/>;
export interface NavEntry{label:string;path:string}
export function AppShell({entries,current,title,children}:{entries:NavEntry[];current:string;title:string;children:ReactNode}){
  const[open,setOpen]=useState(false);
  return<div className="shell"><a className="skip" href="#main">Skip to content</a>
    <nav className={`side ${open?'open':''}`} aria-label="Main" id="nav"><h2>ERP</h2>{entries.map(e=><a key={e.path} href={`#${e.path}`} aria-current={e.path===current?'page':undefined} onClick={()=>setOpen(false)}>{e.label}</a>)}</nav>
    <div><header className="top"><IconButton label="Toggle navigation" aria-expanded={open} aria-controls="nav" onClick={()=>setOpen(!open)}><span aria-hidden>☰</span></IconButton>
      <input className="search field" type="search" aria-label="Search (not yet available)" placeholder="Search: not yet available" disabled/>
      <Dropdown label="Notifications">No notification service yet.</Dropdown><Dropdown label="Profile">Sign-in arrives in Phase 2.</Dropdown></header>
      <main className="page" id="main" tabIndex={-1}><div className="crumbs" aria-label="Breadcrumb">Platform / {title}</div><h1>{title}</h1>{children}</main></div></div>;
}
export function SignInVisual({onSubmit}:{onSubmit:()=>void}){
  const[mode,setMode]=useState<'signin'|'register'>('signin'),[moved,setMoved]=useState(false);
  const swap=()=>{setMoved(true);setMode(m=>m==='signin'?'register':'signin')},signin=mode==='signin';
  return<main className="auth"><div className={`split ${mode} ${moved?'moved':''}`}>
    <div className="wave"><h1>{signin?'Welcome back':'Start here'}</h1><p>{signin?'Your business, in one place.':'Set up your workspace.'}</p><p><Badge>Design preview: no account is created or checked</Badge></p><div className="orb a" aria-hidden/><div className="orb b" aria-hidden/></div>
    <form className="panel" key={mode} onSubmit={e=>{e.preventDefault();onSubmit()}}><h2>{signin?'Sign in':'Create account'}</h2>
      {!signin&&<Input label="Name" autoComplete="off"/>}<Input label="Email" type="email" autoComplete="off"/><Input label="Password" type="password" autoComplete="off"/>
      <div className="row"><Button type="submit">{signin?'Sign in':'Create account'}</Button><Button variant="secondary" onClick={swap}>{signin?'Create an account':'I have an account'}</Button></div></form></div></main>;
}
