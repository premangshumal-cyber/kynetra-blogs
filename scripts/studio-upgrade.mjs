import {testServer} from './test-server.mjs';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
// Run in its own process. The loopback server serves public/ from cwd.
const current=process.cwd(),previous=resolve(process.argv[2]);
const server=await testServer();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 process.chdir(previous);
 const page=await browser.newPage();
 page.setDefaultTimeout(10000);
 await page.goto(server.url+'/studio');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 const version=()=>page.evaluate(async()=> (await caches.keys()).find(k=>k.startsWith('kynetra-studio-')));
 const before=await version();
 assert.ok(before);
 process.chdir(current);
 await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(true),{once:true}));await reg.update();return changed});
 await page.waitForFunction(async old=>(await caches.keys()).every(k=>k!==old),before);
 await page.reload();
 assert.ok(await version());
 assert.equal(await page.locator('#retry-dashboard').count(),1);
 await page.fill('#token',server.secret);
 await page.click('#connect');
 await page.waitForSelector('.metric');
 assert.equal(await page.evaluate(async()=>{
  for(const name of await caches.keys()){
   const cache=await caches.open(name);
   if((await cache.keys()).some(req=>new URL(req.url).pathname.startsWith('/api/')))return true;
  }
  return false;
 }),false);
 console.log('Updated Studio shell and signed in with no API responses in Cache Storage');
}finally{process.chdir(current);await browser.close();await server.close()}
