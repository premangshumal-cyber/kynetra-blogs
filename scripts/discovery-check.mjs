import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {testServer} from './test-server.mjs';
import {saveNotice} from '../lib/opportunities.js';
const server=await testServer({discovery:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
try{
 const {db,url}=server,admin={role:'administrator',id:null};
 const save=(title,kind,region)=>db.transaction(q=>saveNotice(q,{title,kind,region,description:'MSc in Geography and Hydrology. GATE optional.',source_url:'https://example.edu/notice',state:'published'},admin));
 await save('Geography doctoral admission','phd','West Bengal');
 const river=await save('River morphology research','project','Gujarat');
 const v=JSON.stringify([1,...Array(383).fill(0)]);
 await db.query("INSERT INTO discovery.passages(hash,body,embedding) VALUES('pdf','Rare palaeochannel evidence',$1)",[v]);
 await db.query("INSERT INTO discovery.jobs(id,revision,state,indexed_at) VALUES($1,1,'ready',now())",[river.id]);
 await db.query("INSERT INTO discovery.parts(id,revision,ordinal,page,hash) VALUES($1,1,1,7,'pdf')",[river.id]);
 await save('MSc recruitment','state','Gujarat');
 await db.query(`UPDATE appearance SET live='{"analytics":true}' WHERE singleton=1`);
 const count=async()=>Number((await db.query("SELECT coalesce(sum(hits),0) AS n FROM discovery.metrics")).rows[0].n);
 const sample='/search?q=geography&measure=true';
 for(const opts of [{headers:{dnt:'1'}},{headers:{'sec-gpc':'1'}},{method:'HEAD'}]){
  assert.equal((await fetch(url+sample,opts)).status,200);
 }
 assert.equal((await fetch(url+'/search?q=geography+without+JRF')).status,200);
 assert.equal(await count(),0);
 assert.equal((await fetch(url+sample)).status,200);
 assert.equal(await count(),1);
 await db.query(`UPDATE appearance SET live='{}' WHERE singleton=1`);
 const errors=[];
 const expected=['PhD in Geography without JRF','Research projects related to river morphology','Government jobs for MSc graduates','Hydrology projects without GATE','PhD opportunities in West Bengal'];
 const baseline=new Map();
 let step=0;
 for(const width of [320,360,375,390,412,414,430,480,600,767,768,820,900,980,1024,1280,1366,1440,1536,1920]){
  const p=await browser.newPage({viewport:{width,height:850},colorScheme:width%3?'light':'dark',reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(e.message));
  let modules=0,requests=0;
  p.on('request',r=>{const u=new URL(r.url());if(u.pathname==='/mobile-portal.js')modules++;if(u.searchParams.get('q'))requests++});
  await p.goto(url);
  if(width<768)await p.locator('.mp-filter').waitFor();
  assert.equal(await p.locator('a[data-example]').count(),5);
  assert.equal(await p.locator('.mp-nav button,.mp-nav a').count(),width<768?4:0);
  assert.equal(requests,0);if(width>=768)assert.equal(modules,0);
  assert.deepEqual(await p.locator('a[data-example]').allTextContents(),expected);
  assert.deepEqual(await p.locator('.list [data-notice-card]').evaluateAll(rows=>rows.map(r=>r.dataset.kind)),['phd']);
  const choice=p.locator('a[data-example]').nth(step++%5),query=await choice.textContent();
  await choice.click();await p.waitForFunction(q=>new URLSearchParams(location.search).get('q')===q,query);
  await p.locator('.list .notice-entry').first().waitFor({timeout:5000});
  if(width<768)await p.locator('.mp-filter').waitFor();
  assert.equal(await p.locator('form.search [name=q]').inputValue(),query);
  assert.equal(requests,1);
  const links=await p.locator('.list a.t').evaluateAll(rows=>rows.map(r=>r.pathname));
  if(baseline.has(query))assert.deepEqual(links,baseline.get(query));
  else baseline.set(query,links);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if([390,1366].includes(width)){
   const response=await p.goto(url+'/search?q=palaeochannel');
   assert.equal(response.headers()['cache-control'],'private, no-store');
   if(width<768)await p.locator('.mp-filter').waitFor();
   await p.locator('.discovery-note summary').click({timeout:5000});
   await p.locator('.discovery-note[open] p').waitFor({timeout:3000});
   assert.ok(p.url().includes('q=palaeochannel'));
  }
  await p.close();
 }
 for(const javaScriptEnabled of [false,true]){
  const fallback=await browser.newPage({javaScriptEnabled,viewport:{width:390,height:820}});
  if(javaScriptEnabled)await fallback.route('**/mobile-portal.js',route=>route.abort());
  await fallback.goto(url);
  await fallback.locator('form.search select[name=kind]').waitFor({state:'visible',timeout:5000});
  await fallback.locator('a[data-example]').first().click();
  await fallback.waitForURL(/q=/);
  assert.equal(await fallback.locator('.list a.t').count(),1);
  await fallback.close();
 }
 const blocked=await browser.newPage({viewport:{width:390,height:820}});
 await blocked.route('**/site.js',route=>route.abort());
 await blocked.goto(url);
 await blocked.locator('form.search select[name=kind]').waitFor({state:'visible',timeout:6000});
 await blocked.close();
 const p=await browser.newPage({viewport:{width:390,height:820}});
 p.on('pageerror',e=>errors.push(e.message));
 let unblock,started;
 const lock=new Promise(resolve=>{unblock=resolve}),seen=new Promise(resolve=>{started=resolve});
 await p.route('**/notifications?*',async route=>{started();await lock;await route.continue()});
 await p.goto(url);
 await p.locator('.mp-filter').waitFor();
 await p.locator('[data-example]').first().click();await seen;
 await p.locator('.mp-filter').click();await p.locator('dialog[open]').waitFor();
 await p.setViewportSize({width:980,height:820});await p.locator('.mp-nav').waitFor({state:'detached'});
 assert.equal(await p.locator('dialog[open]').count(),0);
 assert.equal(await p.locator('form.search [name=q]').inputValue(),'PhD in Geography without JRF');
 unblock();await p.waitForURL(/notifications\?/);
 await p.setViewportSize({width:390,height:820});await p.locator('.mp-bookmark').first().waitFor();
 assert.equal(await p.locator('.mp-filter').count(),1);
 await p.locator('.mp-bookmark').first().click();
 assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('kynetra-notice:')).length),1);
 await p.goto(url+'/studio');
 await p.locator('#token').fill(server.secret);await p.locator('#connect').click();
 await p.locator('[data-page=analytics]').click({timeout:7000});
 await p.locator('.search-management summary').click();await p.locator('[data-index-action=status]').click();
 await p.locator('#search-health').getByText(/of 3 notices indexed/).waitFor({timeout:5000});
 await p.locator('#search-toggle').click();await p.locator('#search-health').getByText(/^Disabled/).waitFor({timeout:5000});
 await p.locator('#search-toggle').click();await p.locator('#search-health').getByText(/^Enabled/).waitFor({timeout:5000});
 assert.deepEqual(errors,[]);
 console.log('Passed 20 viewports, query counts, mobile remount during search, bookmarks and Studio status/toggles.');
}finally{await browser.close();await server.close()}
