import {testServer} from './test-server.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root=process.argv[2]||'/tmp/inbox-check';
await mkdir(root,{recursive:true});
process.env.KYNETRA_VERIFIED_SENDERS='fixture@kynetra.in';
const server=await testServer(),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
page.setDefaultTimeout(9000);
const errors=[];
page.on('pageerror',e=>errors.push(e.name));
page.on('dialog',d=>d.accept());
const snap=async name=>page.screenshot({path:root+'/'+name+'.png',animations:'disabled'});
const click=sel=>page.locator(sel).first().click();
const wait=sel=>page.locator(sel).first().waitFor();
const action=name=>page.getByRole('button',{name,exact:true}).first().click();
try{
 await page.route('https://kynetra.in/apple-touch-icon.png',r=>r.fulfill({path:'public/apple-touch-icon.png'}));
 for(const [i,[name,topic,subject,message]] of [
 ['Ananya Sen','Incorrect notification','Geography · application deadline','Could you check the closing date for the Geography research fellowship? The department has posted a revised notice.'],
 ['Arjun Rao','Broken PDF','Unable to open the prospectus','The prospectus does not load on my phone.'],
 ['Sara Ali','General enquiry','Research eligibility','Is a postgraduate degree required?'],
 ['Neha Roy','Website feedback','Subject filters','The new subject filters make browsing much easier.'],
 ['Kabir Das','Institutional submission','New doctoral programme','I would like to share a new opportunity.']
 ].entries()){
  const document={name,email:'reader'+i+'@example.invalid',topic,subject,message,url:'',desk:{status:['Unread','In progress','Awaiting reply','Resolved','Open'][i]}};
  await server.db.query("INSERT INTO enquiries(id,document,created_at,resolved) VALUES($1,$2::text::jsonb,now()-($3::int*interval '1 hour'),$4)",[crypto.randomUUID(),JSON.stringify(document),i,i===3]);
 }
 const navigate=async()=>{await click('[data-page=inbox]');await wait('.mb-open');await click('.mb-open');await wait('#mb-thread h2')};
 await page.goto(server.url+'/studio');await page.fill('#token',server.secret);await click('#connect');await navigate();
 await snap('desktop');
 const started=Date.now();await page.locator('.mb-open').first().press('ArrowDown');
 assert.equal(await page.locator('.mb-open').nth(1).evaluate(el=>el===document.activeElement),true);
 console.log('Keyboard navigation ms',Date.now()-started);
 const queryStart=Date.now();
 await page.fill('#mb-search','prospectus');await page.waitForFunction(()=>document.querySelectorAll('.mb-open').length===1);
 console.log('Search ms',Date.now()-queryStart);
 await click('#mb-clear');await page.waitForFunction(()=>document.querySelectorAll('.mb-open').length===4);
 await page.fill('#mb-thread textarea','Private fixture note');await action('Add private note');await wait('.mb-event.note');
 await action('Reply via Mail');await page.selectOption('#mb-compose [name=template]','t3');await click('#mb-insert');
 await page.waitForFunction(()=>document.querySelector('#mb-saved').textContent.startsWith('Draft saved'));
 assert.equal(await page.inputValue('#mb-compose [name=from]'),'fixture@kynetra.in');
 assert.equal(await page.locator('#mb-direct').isVisible(),false);
 await snap('composer');
 await page.reload();await navigate();await action('Reply via Mail');await wait('#mb-compose');
 assert.match(await page.inputValue('#mb-compose [name=body]'),/institution/i);
 await click('#mb-preview');await wait('#mb-dialog iframe');
 const frame=page.frameLocator('#mb-dialog iframe');await frame.locator('table').first().waitFor();
 assert.doesNotMatch(await frame.locator('body').innerText(),/Private fixture/);
 const email=await browser.newPage({viewport:{width:710,height:1200}});
 await email.route('https://kynetra.in/apple-touch-icon.png',r=>r.fulfill({path:'public/apple-touch-icon.png'}));
 await email.setContent((await frame.locator('body').innerHTML()).replace('src="/apple-touch-icon.png"','src="https://kynetra.in/apple-touch-icon.png"'));
 await email.locator('table').first().screenshot({path:root+'/email.png'});
 await email.close();
 await snap('preview');await action('Mobile');await snap('preview-mobile');await click('#mb-dismiss');
 const download=page.waitForEvent('download');await click('#mb-eml');assert.match((await download).suggestedFilename(),/\.eml$/);
 await click('#mb-plain');await page.waitForFunction(()=>document.querySelector('#mb-flash').textContent.includes('Copied'));
 assert.doesNotMatch(await page.evaluate(()=>navigator.clipboard.readText()),/Private fixture/);
 await click('#mb-copy');await page.waitForFunction(()=>document.querySelector('#mb-flash').textContent.includes('Formatted reply'));
 await page.context().route('https://mail.zoho.in/**',r=>r.fulfill({contentType:'text/html',body:'<p>Mock compose</p>'}));
 const opened=page.context().waitForEvent('page',{timeout:7000});
 await click('#mb-zoho');
 const composer=await opened;
 await composer.waitForLoadState('domcontentloaded');
 assert.equal(composer.url(),'https://mail.zoho.in/zm/#compose');
 await composer.close();
 await page.bringToFront();
 assert.equal(await page.locator('.mb-event.manual').count(),0);
 for(const id of ['t19','t20','t21','t2']){
  await page.selectOption('#mb-compose [name=template]',id);await click('#mb-insert');await click('#mb-copy');
 await page.getByText('Verify the stated outcome before continuing.',{exact:true}).first().waitFor();
  await page.check('#mb-confirm input');
  await page.fill('#mb-compose [name=body]','Revised outcome');
  assert.equal(await page.isChecked('#mb-confirm input'),false);
 }
 await page.selectOption('#mb-compose [name=template]','t3');await click('#mb-insert');
 await click('#mb-settings');await wait('#mb-dialog select');await action('Duplicate');await action('Save settings');await page.locator('#mb-modal').waitFor({state:'hidden'});
 await page.locator('#mb-log').evaluate(el=>{el.click();el.click()});await page.getByText(/Manual record ·/).first().waitFor();
 assert.equal(await page.getByText(/Manual record ·/).count(),1);
 await action('Resolve');await action('Reopen');await page.waitForFunction(()=>document.querySelector('#mb-thread .mb-status').textContent==='Open');
 await click('#mb-thread summary');await action('Move to trash');await page.waitForFunction(()=>document.querySelector('#mb-thread .mb-status').textContent==='Trash');
 await click('#mb-thread summary');await action('Restore');await page.waitForFunction(()=>document.querySelector('#mb-thread .mb-status').textContent==='Open');
 await page.setViewportSize({width:390,height:844});await click('#mb-back');await page.evaluate(()=>window.scrollTo(0,0));await snap('mobile');
 await click('.mb-open');await snap('conversation');
 for(const width of [320,360,390,412,768,1024,1280,1440,1920]){
  await page.setViewportSize({width,height:844});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  console.log('overflow',width,overflow);assert.equal(overflow,0);
 }
 await click('#appearance');await snap('dark');
 assert.deepEqual(errors,[]);
 console.log('Contact workflow passed');
} catch(e){console.log('Diagnostic',await page.locator('#status').textContent(),errors);await snap('failure');throw e}
finally{await browser.close();await server.close()}
