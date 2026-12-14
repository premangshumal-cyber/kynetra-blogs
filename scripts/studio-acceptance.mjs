import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const baseline=process.argv.includes('--baseline');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const root='https://studio.invalid/';
try{
for(const named of [false,true]){
 let valid=false,log=[],fault='',times=[];
 const page=await browser.newPage({serviceWorkers:'block',hasTouch:true});
 page.setDefaultTimeout(4000);
 page.on('pageerror',e=>{throw e});
 await page.route('**/*',async route=>{
  const req=route.request(),url=req.url();
  if(!url.startsWith(root))return route.abort();
  const path=url.slice(root.length);
  if(!path.startsWith('api/')){
   const file=path==='studio'?'studio.html':path;
   if(!/^[\w./-]+$/.test(file)||file.includes('..'))return route.abort();
   return route.fulfill({path:'public/'+file}).catch(()=>route.abort());
  }
  const {action}=req.postDataJSON();log.push(action);
  const allowed=valid;
  if(action==='login'){
   assert.equal(path,named?'api/accounts':'api/content');
   await delay(120);
   if(fault==='login')return route.fulfill({status:503,json:{error:'Unavailable'}});
   if(fault!=='invalid')valid=true;
  }
  if(action==='logout')valid=false;
  if(action==='list')await delay(fault==='slow'?600:100);
  if(action==='overview'&&fault==='overview')return route.fulfill({status:503,json:{}});
  if(action==='list'&&fault==='list'&&allowed)return route.fulfill({status:503,json:{error:'Unavailable'}});
  if(action!=='logout'&&!(action==='login'?valid:allowed))return route.fulfill({status:401,json:{error:'Unauthorized'}});
  await route.fulfill({json:action==='list'?{role:named?'editor':'administrator',storage:'postgres',articles:[],ads:[],version:1}:action==='overview'?{counts:{},recent:[],attention:[]}:{ok:true}});
 });
 const btn=page.locator(named?'#password-login button':'#connect');
 async function start(){
  await page.goto(root+'studio');
  if(named){await page.locator('details:has(#password-login) summary').click();await page.fill('#username','fixture')}
  await page.fill(named?'#password':'#token',crypto.randomUUID());
 }
 await start();
 await page.screenshot({path:'/tmp/'+(baseline?'before':'after')+named+'.png'});
 await btn.evaluate(b=>{for(let i=0;i<10;i++)b.click()});
 console.log({named,disabled:await btn.isDisabled(),label:await btn.textContent()});
 await page.waitForSelector('.metric');await delay(150);console.log(log);
 if(!baseline)assert.equal(log.filter(x=>x==='login').length,1);
 log=[];await page.reload();await page.waitForSelector('.metric');console.log('restore',log);
 if(baseline){await page.close();continue}
 assert.deepEqual(log,['list','overview']);
 for(const width of [320,360,390,412,768,1024,1280,1440,1920]){
  await page.setViewportSize({width,height:800});
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  const dashboard=await overflow();
  valid=false;await start();
  const login=await overflow();
  assert.equal(dashboard+login,0);console.log({width,dashboard,login});
  await btn.tap();await page.waitForSelector('.metric');
  await page.click('#appearance');
 }
 for(const failure of ['invalid','login','list','overview','slow','enter','five']){
  valid=false;fault=failure;log=[];await start();
  if(fault==='enter')await page.press(named?'#password':'#token','Enter');
  else if(fault==='five')await btn.evaluate(b=>{for(let i=0;i<5;i++)b.click()});
  else await btn.click();
  if(['invalid','login'].includes(failure)){
   await page.waitForFunction(()=>document.querySelector('#auth-message').textContent.includes('try again'));
   assert.ok(await btn.isEnabled());fault='';await btn.click();
  }
  if(failure==='overview'){await page.getByText('Retry overview').waitFor();fault='';await page.getByText('Retry overview').click()}
  if(failure==='list'){
   await page.waitForSelector('#retry-dashboard');fault='';await page.click('#retry-dashboard');
  }
  await page.waitForSelector('.metric');
  assert.equal(log.filter(a=>a==='login').length,['invalid','login'].includes(failure)?2:1);
 }
 fault='';
 for(let i=0;i<20;i++){
  await Promise.all([page.waitForEvent('load'),page.click('#logout')]);
  assert.equal(valid,false);
  log=[];
  if(named){await page.locator('details:has(#password-login) summary').click();await page.fill('#username','fixture')}
  await page.fill(named?'#password':'#token',crypto.randomUUID());
  const begin=Date.now();await btn.click();
  assert.equal(await btn.textContent(),'Signing in…');
  const feedback=Date.now()-begin;
  await page.locator('.metric').first().waitFor();
  times.push([feedback,Date.now()-begin]);
  assert.equal(log.filter(a=>a==='login').length,1);
 }
 console.log('cycles',named,JSON.stringify(times));
 await page.close();
}
}finally{await browser.close()}
