import {chromium,firefox} from 'playwright-core';
import {testServer} from './test-server.mjs';
import {performance} from 'node:perf_hooks';
import {stat} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [folder,...sizes]=process.argv.slice(2);
if(!folder)throw Error('Supply generated fixture directory and sizes');
const engine=process.env.KYNETRA_TEST_BROWSER || 'chromium';
const launch={
 chromium:()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--disable-dev-shm-usage']}),
 firefox:()=>firefox.launch(),
 edge:()=>chromium.launch({channel:'msedge'})
};
if(!Object.hasOwn(launch,engine))throw Error('Choose chromium, firefox or edge');
const browser=await launch[engine](),server=await testServer();
let page,stage='start';
const until=async(text,timeout=60000)=>page.waitForFunction(t=>document.getElementById('status').textContent.includes(t),text,{timeout});
const elapsed=t=>Math.round(performance.now()-t);
try{
 for(const n of (sizes.length?sizes:['1','5','10','25','50','100','150','200'])){
  const context=await browser.newContext({viewport:{width:1280,height:860}});
  page=await context.newPage();
  page.on('pageerror',e=>console.error('Browser error:',e.message));
  await page.goto(server.url+'/studio');await page.locator('#token').fill(server.secret);await page.locator('#connect').click();await until('Signed in');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.locator('[data-page="library"]').waitFor();
  const file=join(folder,'field-'+n+'.docx'),start=performance.now();
  stage=n+' import';await page.locator('#new').click();await page.locator('#word').setInputFiles(file);await until('Import ready',180000);
  const conversion=elapsed(start),body=page.locator('.ProseMirror');
  const expected=Math.ceil(Number(n)/2);
  assert.equal(await body.locator('img[src^="/api/media"]').count(),expected);assert.equal(await body.locator('table').count(),1);assert.match(await body.innerText(),/বাংলা/);assert.match(await body.innerText(),/\(Q\) \/ \(A\)/);
  await body.locator('p').first().click();await page.keyboard.press('End');await page.keyboard.type(' Edited in Studio.');
  await page.locator('#draft').click();stage=n+' save';await until('Article saved',180000);
  await page.close();page=await context.newPage();await page.goto(server.url+'/studio');await page.getByRole('button',{name:'Article library',exact:true}).click();await page.locator('#articles .record').filter({hasText:'Field manuscript '+n+' MiB'}).click();
  await page.locator('#preview').click();assert.match(await page.locator('#preview-body').innerText(),/Edited in Studio/);await page.locator('#preview').click();
  stage=n+' publish';await page.locator('#publish').click();await until('Article published',180000);
  const article='/article/field-manuscript-'+n+'-mib';
  const reader=await browser.newContext();const p=await reader.newPage();const result=await p.goto(server.url+article);assert.equal(result.status(),200);
  assert.equal(await p.locator('#body table').count(),1);assert.equal(await p.locator('#body img').count(),expected);assert.match(await p.locator('#body').innerText(),/Edited in Studio/);
  const media=await p.locator('#body img').first().getAttribute('src');assert.equal((await reader.request.get(server.url+media)).status(),200);
  await page.locator('.ProseMirror p').first().click();await page.keyboard.press('End');await page.keyboard.type(' Second edition.');await page.locator('#publish').click();await until('Article published');await p.reload();assert.match(await p.locator('#body').innerText(),/Second edition/);
  stage=n+' campaign';await page.locator('[data-page="ads"]').click();await page.locator('#newad').click();await page.locator('#ad-title').fill('Isolated banner');await page.locator('#ad-url').fill('https://example.org/');await page.locator('#ad-slot').selectOption('after');await page.locator('#ad-enabled').check();await page.locator('#savead').click();await until('Campaign saved');await p.reload();assert.equal(await p.locator('.ad a').count(),1);
  await page.locator('#ad-enabled').uncheck();await page.locator('#savead').click();await until('Campaign saved');await p.reload();await p.waitForFunction(()=>!document.querySelector('.ad a'));
  await page.locator('[data-page="library"]').click();await page.locator('#articles .record').filter({hasText:'Field manuscript '+n+' MiB'}).click();
  await page.locator('#draft').click();await until('Article saved');assert.equal((await reader.request.get(server.url+article)).status(),404);
  await page.locator('#publish').click();await until('Article published');assert.equal((await reader.request.get(server.url+article)).status(),200);
  stage=n+' backup';const backup=await page.evaluate(async()=>{const r=await fetch('/api/content',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'backup'})});return r.json()});
  assert.ok(backup.sha256&&backup.snapshot.articles.some(a=>a.slug==='field-manuscript-'+n+'-mib'));
  const {verifyBackup}=await import('../lib/backup.js');verifyBackup(backup);
  if(n==='200'||n==='1'){
   for(const width of [390,768,1280]){await p.setViewportSize({width,height:850});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)}
  }
  await reader.close();await context.close();console.log(JSON.stringify({sizeMiB:Number(n),bytes:(await stat(file)).size,images:expected,conversionMs:conversion,workflowMs:elapsed(start)}));
 }
} catch(e){console.error('Stage:',stage,'Status:',(page && !page.isClosed() ? await page.locator('#status').textContent({timeout:2000}).catch(()=>'') : 'workspace closed'));throw e}
finally{await browser.close();await server.close()}

