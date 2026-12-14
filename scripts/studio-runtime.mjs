import {testServer} from './test-server.mjs';
import {createUser} from '../lib/accounts.js';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
let server=await testServer();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const password=crypto.randomUUID();

 let count=0;
 const counted=query=>(...args)=>{count++;return query(...args)};
 async function setup(){
 await createUser(server.db,{username:'fixture',password,role:'editor'});
 const tx=server.db.transaction;
 server.db.query=counted(server.db.query);
 server.db.transaction=fn=>tx(q=>fn(counted(q)));
 }
 await setup();
 for(const named of [false,true]){
  let page,requests=[],times=[];
  for(let i=0;i<Number(process.env.CYCLES||20);i++){
   if(i===0||i===10){
    if(page)await page.context().close();
    // Independent database fixtures keep each test run within the login limit.
    if(i===10&&named){await server.close();server=await testServer();await setup()}
    page=await browser.newPage({serviceWorkers:'block'});
    page.setDefaultTimeout(10000);
    await page.addInitScript(()=>{
     let start;
     document.addEventListener('submit',()=>{start=performance.now()},true);
     document.addEventListener('submit',event=>{
      if(event.target.getAttribute('aria-busy')==='true')
       window.feedback=performance.now()-start;
     });
    });
    page.on('request',r=>{if(r.method()==='POST')requests.push(r.postDataJSON().action)});
    await page.goto(server.url+'/studio');
   }
   if(named){await page.locator('details:has(#password-login) summary').click();await page.fill('#username','fixture')}
   await page.fill(named?'#password':'#token',named?password:server.secret);
   count=0;requests=[];
   const begin=Date.now();
   await page.click(named?'#password-login button':'#connect');

   await page.waitForSelector('.metric');
   const duration=Date.now()-begin;
   const feedback=await page.evaluate(()=>window.feedback);
   if(!process.env.BASELINE)assert.ok(Number.isFinite(feedback));
   times.push([feedback,duration,count]);
   assert.equal(requests.filter(x=>x==='login').length,1);
   if(i===0){
    console.log({named,requests,count});
    count=0;requests=[];
    await page.reload();await page.waitForSelector('.metric');console.log('restore',requests,count);
    if(!process.env.BASELINE)assert.deepEqual(requests,['list','overview']);
   }
   await Promise.all([page.waitForEvent('load'),page.click('#logout')]);
   await page.waitForSelector('#login');
  }
  console.log('cycles',named,JSON.stringify(times));
  await page.context().close();
 }
}finally{await browser.close();await server.close()}
