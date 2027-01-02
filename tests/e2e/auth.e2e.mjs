// Full login flow in the real Workers runtime. Needs a migrated database with both app roles and a built web app.
import{spawn,execFileSync}from'node:child_process';import{createHmac,randomUUID,randomBytes}from'node:crypto';import{writeFileSync,rmSync,existsSync}from'node:fs';import assert from'node:assert/strict';import{chromium}from'playwright';
const{DATABASE_URL,APP_DATABASE_URL,AUTH_DATABASE_URL,SHOTS_DIR}=process.env;assert(DATABASE_URL&&APP_DATABASE_URL&&AUTH_DATABASE_URL,'database URLs required');
const vars='apps/worker/.dev.vars';assert(!existsSync(vars),'refusing to overwrite .dev.vars');writeFileSync(vars,`AUTH_SECRET=${randomBytes(48).toString('base64')}\n`);
const base='http://localhost:8787',email=`e2e-${Date.now()}@example.test`;
const w=spawn('pnpm',['exec','wrangler','dev','--port','8787'],{cwd:'apps/worker',detached:true,stdio:'ignore',env:{...process.env,CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE:APP_DATABASE_URL,CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_AUTH_HYPERDRIVE:AUTH_DATABASE_URL,WRANGLER_SEND_METRICS:'false'}});
let browser;
try{
  let up=false;for(let i=0;i<120&&!up;i++){try{up=(await fetch(`${base}/health/live`)).ok}catch{}if(!up)await new Promise(r=>setTimeout(r,500))}assert(up,'worker did not start');
  const link=execFileSync('node',['tools/bootstrap-owner.mjs',email,'E2E Company'],{env:{...process.env,APP_URL:base}}).toString().trim();
  browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  const p=await browser.newPage({viewport:{width:1200,height:820}}),errors=[],password=randomUUID();p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true}),heading=name=>p.getByRole('heading',{name}).waitFor(),step=n=>console.log('PASS',n);
  const shot=name=>SHOTS_DIR&&p.screenshot({path:`${SHOTS_DIR}/${name}.png`});
  const signIn=async()=>{await heading('Sign in');await p.getByLabel('Email').fill(email);await p.getByLabel('Password').fill(password);await button('Sign in').click()};
  await p.goto(link);await p.getByLabel('Your name').fill('Owner');await p.getByLabel(/^Password/).fill(password);await button('Join').click();await heading('Sign in');step('invitation accepted');
  await signIn();await heading('Active sessions');step('sign in');
  await p.getByLabel('Password',{exact:true}).fill(password);await button('Set up').click();
  const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',bits=[...await p.getByTestId('totp').textContent()].map(c=>A.indexOf(c).toString(2).padStart(5,'0')).join(''),key=Buffer.from(bits.match(/.{8}/g).map(x=>parseInt(x,2)));
  const code=()=>{const m=Buffer.alloc(8);m.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',key).update(m).digest(),o=h[19]&15;return String((h.readUInt32BE(o)&0x7fffffff)%1e6).padStart(6,'0')};
  await p.getByLabel('Code from the app').fill(code());await button('Confirm').click();await p.getByText('On',{exact:true}).waitFor();step('TOTP enrolled');
  await button('Sign out').click();await signIn();await heading('Two-factor check');await shot('phase2-two-factor');
  await p.getByLabel('Authenticator code').fill(code());await button('Verify').click();await heading('Active sessions');step('two-factor sign in');await shot('phase2-account');
  await p.goto(`${base}/#/people`);await heading('Members');await p.getByLabel('Email').fill('staff@example.test');await button('Send invitation').click();await p.getByText('Invitation sent.').waitFor();step('invitation sent');await shot('phase2-people');
  await button('Revoke invitation for staff@example.test').click();await p.getByText('None.').waitFor();step('invitation revoked');
  await p.getByLabel('Role name').fill('Clerk');await p.getByLabel('users.read').check();await button('Save role').click();await p.getByText('Role saved.').waitFor();step('role created');
  await p.goto(`${base}/#/companies`);await p.getByLabel('Company name').fill('North');await p.getByLabel('Company code').fill('N1');await button('Add company').click();await heading('North (N1)');
  await p.getByLabel('Branch name').fill('Depot');await p.getByLabel('Branch code').fill('D1');await button('Add branch').click();await p.getByText('Depot (D1)').waitFor();step('company and branch created');
  await p.getByLabel('Company',{exact:true}).selectOption({label:'North'});await p.getByLabel('Branch',{exact:true}).selectOption({label:'Depot'});
  await p.goto(`${base}/#/people`);await heading('Members');assert.equal(await p.getByRole('heading',{name:'Role editor'}).count(),0);step('branch switch hides organization-wide tools');
  await button('Sign out').click();await heading('Sign in');await p.goto(`${base}/#/account`);await heading('Sign in');step('signed-out user is returned to sign in');
  assert.deepEqual(errors,[]);
}finally{await browser?.close();rmSync(vars);try{process.kill(-w.pid)}catch{}}
