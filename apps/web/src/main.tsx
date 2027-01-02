import React,{useEffect,useState}from'react';import{createRoot}from'react-dom/client';
import{AppShell,Button,Card,Input,Textarea,Select,Checkbox,Radio,Toggle,Modal,Tooltip,Tabs,Badge,Toast,Progress}from'../../../packages/ui/src/index.js';
import'../../../packages/ui/src/ui.css';
import{SignIn,Forgot,Reset,Invite,Workspace}from'./account.js';
const entries=[{label:'Design system',path:'/'},{label:'Sign in',path:'/sign-in'}];
function Gallery(){
  const[modal,setModal]=useState(false),[toast,setToast]=useState(''),[name,setName]=useState('');
  return<><div className="grid">
    <Card title="Buttons"><div className="row"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button loading>Saving</Button><Button disabled>Disabled</Button></div></Card>
    <Card title="Forms"><Input label="Company name" value={name} onChange={e=>setName(e.target.value)} error={name.length===1?'Use at least 2 characters':undefined}/><Select label="Currency" options={['PKR','USD','EUR']}/><Textarea label="Notes"/></Card>
    <Card title="Choices"><Checkbox label="Send copy"/><Radio label="Monthly" name="p"/><Radio label="Yearly" name="p"/><Toggle label="Compact rows"/></Card>
    <Card title="Feedback"><div className="row"><Badge>Draft</Badge><Button onClick={()=>setModal(true)}>Open dialog</Button><Button variant="secondary" onClick={()=>{setToast('Preview saved locally only');setTimeout(()=>setToast(''),2500)}}>Show toast</Button><Tooltip text="Extra help"><Button variant="secondary">Help</Button></Tooltip></div><Progress label="Example progress" value={60}/></Card>
    <Card title="Tabs"><Tabs tabs={[{label:'Details',content:'Details panel'},{label:'History',content:'History panel'}]}/></Card>
  </div><Modal open={modal} onClose={()=>setModal(false)} title="Example dialog"><p>Focus stays inside until closed.</p></Modal><Toast message={toast}/></>;
}
function App(){
  const route=()=>location.hash.slice(1)||'/',[hash,setHash]=useState(route);
  useEffect(()=>{const f=()=>setHash(route());addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  const[path,query]=hash.split('?'),q=new URLSearchParams(query);
  if(path==='/sign-in')return<SignIn/>;
  if(path==='/forgot')return<Forgot/>;
  if(path==='/reset')return<Reset token={q.get('token')??''}/>;
  if(path==='/invite')return<Invite tenantId={q.get('tenant')??''} token={q.get('token')??''}/>;
  if(path==='/account'||path==='/people'||path==='/companies')return<Workspace path={path}/>;
  return<AppShell entries={entries} current="/" title="Design system"><Gallery/></AppShell>;
}
createRoot(document.getElementById('root')!).render(<App/>);
