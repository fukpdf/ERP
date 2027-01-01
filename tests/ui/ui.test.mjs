import test from'node:test';import assert from'node:assert/strict';
import{chromium}from'playwright';import{preview}from'vite';
import{createRequire}from'node:module';
const axePath=createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const shots=process.env.SHOTS_DIR;
test('design system in a real browser',async t=>{
  const server=await preview({root:'apps/web',preview:{port:4178,strictPort:true},logLevel:'error'});
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  t.after(async()=>{await browser.close();server.httpServer.close()});
  const base='http://localhost:4178/',errors=[];
  const open=async(path,options)=>{const page=await(await browser.newContext(options)).newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.type()==='error'&&errors.push(m.text()));await page.goto(base+path);return page};
  const noSideScroll=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  const shot=async(page,name)=>shots&&(await page.waitForTimeout(name.includes('transition')?0:450),page.screenshot({path:`${shots}/${name}.png`,fullPage:true}));
  await t.test('desktop rendering, navigation and dialog by keyboard',async()=>{
    const p=await open('',{viewport:{width:1280,height:860}});await shot(p,'desktop-shell');
    assert.equal(await p.getByRole('navigation',{name:'Main'}).getByRole('link').count(),2);
    await p.getByRole('button',{name:'Open dialog'}).focus();await p.keyboard.press('Enter');
    assert(await p.getByRole('dialog').isVisible());await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'hidden'});
    await p.getByRole('tab',{name:'Details'}).focus();await p.keyboard.press('ArrowRight');
    assert.equal(await p.getByRole('tab',{name:'History'}).getAttribute('aria-selected'),'true');
    await p.getByLabel('Company name').fill('A');assert.equal(await p.getByLabel('Company name').getAttribute('aria-invalid'),'true');
    assert(await noSideScroll(p));
  });
  await t.test('liquid button and auth card animate',async()=>{
    const p=await open('#/sign-in',{viewport:{width:1280,height:800}});await shot(p,'desktop-sign-in');
    await p.getByRole('button',{name:'Sign in'}).hover();
    await p.getByRole('button',{name:'Create an account'}).click();await p.waitForTimeout(400);await shot(p,'desktop-transition');
    assert.equal(await p.locator('.wave').evaluate(e=>getComputedStyle(e).animationName),'to-right');
    await p.waitForTimeout(900);await shot(p,'desktop-register');assert(await p.getByRole('heading',{name:'Create account'}).isVisible());
  });
  await t.test('phone layout and dark mode',async()=>{
    const p=await open('',{viewport:{width:390,height:844}});assert(!(await p.getByRole('navigation',{name:'Main'}).isVisible()));
    await p.getByRole('button',{name:'Toggle navigation'}).click();assert(await p.getByRole('navigation',{name:'Main'}).isVisible());await p.getByRole('button',{name:'Toggle navigation'}).click();
    assert(await noSideScroll(p));await shot(p,'mobile-shell');
    const s=await open('#/sign-in',{viewport:{width:390,height:844},colorScheme:'dark'});assert(await noSideScroll(s));await shot(s,'mobile-sign-in-dark');
  });
  await t.test('no WCAG A/AA violations found by axe, light and dark',async()=>{
    for(const colorScheme of['light','dark'])for(const path of['','#/sign-in']){
      const p=await open(path,{colorScheme,viewport:{width:1280,height:800}});await p.addScriptTag({path:axePath});await p.waitForTimeout(400);
      const found=await p.evaluate(async()=>(await window.axe.run(document,{runOnly:['wcag2a','wcag2aa']})).violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(', ')));
      assert.deepEqual(found,[],`${colorScheme} ${path}`);
    }
  });
  await t.test('reduced motion removes the sweep',async()=>{
    const p=await open('#/sign-in',{reducedMotion:'reduce'});await p.getByRole('button',{name:'Create an account'}).click();
    assert.equal(await p.locator('.wave').evaluate(e=>getComputedStyle(e).animationDuration),'0.001s');
  });
  assert.deepEqual(errors,[]);
});
