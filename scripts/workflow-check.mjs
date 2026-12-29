import {chromium,firefox} from 'playwright-core';
import {testServer} from './test-server.mjs';
import assert from 'node:assert/strict';
const engine=process.env.KYNETRA_TEST_BROWSER || 'chromium';
const launch={
 chromium:()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--disable-dev-shm-usage']}),
 firefox:()=>firefox.launch(),
 edge:()=>chromium.launch({channel:'msedge'})
};
if(!Object.hasOwn(launch,engine))throw Error('Choose chromium, firefox or edge');
const browser=await launch[engine](),server=await testServer();
const studio=await browser.newPage(),reader=await browser.newPage({viewport:{width:360,height:800}});
const errors=[];
for(const p of [studio,reader]){p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000)}
const enter=async view=>studio.locator('[data-page="'+view+'"]').click();
const fill=(sel,val)=>studio.locator(sel).fill(val);
const click=sel=>studio.locator(sel).click();
const until=text=>studio.waitForFunction(t=>document.getElementById('status').textContent.includes(t),text);
const go=path=>reader.goto(server.url+path);
try{
 await studio.goto(server.url+'/studio');await fill('#token',server.secret);
 let tokenRequests=0;
 await studio.route('**/api/content',async route=>{if(route.request().postDataJSON()?.action==='login'){tokenRequests++;await new Promise(r=>setTimeout(r,1500))}await route.continue()});
 await studio.locator('#sign-in').evaluate(form=>{for(let i=0;i<10;i++)form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
 assert.equal(await studio.locator('#connect').getAttribute('disabled'),'');assert.match(await studio.locator('#auth-message').textContent(),/Signing in/);
 assert.equal(await studio.locator('#password-login button').evaluate(b=>b.disabled),true);
 await studio.locator('#metrics strong').first().waitFor();assert.equal(tokenRequests,1);
 await studio.unroute('**/api/content');

 // An authenticated reload must reuse the first successful session summary.
 let restoredSummaries=0;
 const countSummary=req=>{if(req.url().endsWith('/api/content')&&req.method()==='POST'&&req.postDataJSON()?.action==='list'&&req.postDataJSON()?.summaries===true)restoredSummaries++};
 studio.on('request',countSummary);
 await studio.reload();await studio.locator('#metrics strong').first().waitFor();
 assert.equal(restoredSummaries,1,'Exactly one session summary on restoration');
 studio.off('request',countSummary);

 // Exercise the shared lock and dashboard retry through a real named-account login.
 const pass='local only integration password';
 const created=await studio.request.post(server.url+'/api/accounts',{headers:{Origin:server.url},data:{action:'create',username:'loginfixture',role:'editor',password:pass}});assert.equal(created.status(),200);
 const named=await browser.newPage();named.setDefaultTimeout(12000);named.on('pageerror',e=>errors.push(e.message));
 try{
  let namedRequests=0,summaryAttempts=0,authenticated=false;
  await named.route('**/api/accounts',async route=>{if(route.request().postDataJSON()?.action==='login'){namedRequests++;authenticated=true;await new Promise(r=>setTimeout(r,300))}await route.continue()});
  await named.route('**/api/content',async route=>{if(authenticated&&route.request().postDataJSON()?.action==='list'&&++summaryAttempts===1){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Simulated temporary unavailability'})});return}await route.continue()});
  await Promise.all([named.waitForResponse(r=>r.url().endsWith('/api/content')&&r.request().postDataJSON()?.action==='list'),named.goto(server.url+'/studio')]);
  await named.locator('#login details summary').click();await named.locator('#username').fill('loginfixture');await named.locator('#password').fill(pass);
  await named.locator('#password-login').evaluate(form=>{for(let i=0;i<10;i++)form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
  await named.locator('#retry-dashboard').waitFor({state:'visible'});assert.equal(namedRequests,1);assert.equal(summaryAttempts,1);
  await named.locator('#retry-dashboard').click();await named.locator('#metrics strong').first().waitFor();assert.equal(summaryAttempts,2);assert.equal(namedRequests,1);
 }finally{await named.close()}

 assert.equal(await studio.getByRole('button',{name:/article/i}).count(),0);
 await click('#new');await fill('#notice-form [name=title]','Research position in ecology');
 await fill('#notice-form [name=description]','Apply at the university.');
 await fill('#notice-form [name=source_url]','https://example.edu/jobs');
 await fill('[name=reference]','ENV-123');await click('#check-match');await studio.getByText(/No matching title/).waitFor();
 await click('#notice-draft');await studio.getByText('Notification saved.',{exact:true}).first().waitFor();
 await go('/');assert.equal(await reader.getByText('Research position in ecology').count(),0);
 await click('.notice-title');await fill('#notice-form [name=title]','Doctoral position in ecology and assessment of Indian river corridors and floodplains');
 await fill('#notice-form [name=closes]',new Date(Date.now()+86400000).toISOString().slice(0,10));
 await studio.locator('#notice-verified').check();await click('#notice-publish');await studio.getByText('Notification published or scheduled.',{exact:true}).first().waitFor();
 await go('/');await reader.locator('.soon a.soon-card').waitFor();
 for(const width of [320,360,390]){await reader.setViewportSize({width,height:780});assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Deadline links at '+width)}
 assert.equal(await reader.locator('.mp-due').getAttribute('href'),'/search?sort=closing');
 await reader.locator('.layout[data-home] .list [data-kind=phd] .row').first().click();await reader.getByText('ENV-123').waitFor();
 await enter('ads');await click('#newad');await fill('#ad-title','Isolated banner');await fill('#ad-url','https://example.org/');
 await studio.locator('#ad-slot').selectOption('header');await studio.locator('#ad-enabled').check();await click('#savead');await until('Campaign saved');
 await go('/');await reader.getByText('Isolated banner').waitFor();
 await studio.locator('#ad-enabled').uncheck();await click('#savead');await until('Campaign saved');await go('/');assert.equal(await reader.locator('.ad').count(),0);
 await go('/contact');await reader.keyboard.press('Tab');assert.equal(await reader.evaluate(()=>document.activeElement.className),'skip');
 await reader.keyboard.press('Enter');assert.equal(await reader.evaluate(()=>location.hash),'#main');
 await reader.locator('#theme').click();assert.equal(await reader.evaluate(()=>document.documentElement.dataset.theme),'dark');
 for(const [k,v] of Object.entries({name:'Test',email:'local@example.org',subject:'New deadline',message:'Please check the closing date.'}))await reader.locator('[name='+k+']').fill(v);
 await reader.locator('[name=consent]').check();await reader.locator('#enquiry button').click();await reader.getByText(/in the Kynetra inbox/).waitFor();
 await enter('inbox');await click('#messages > details > summary');await studio.getByText('Please check the closing date.').waitFor();
 const branded=studio.getByRole('button',{name:'Branded reply in Zoho',exact:true});
 await branded.waitFor();
 const fallback=studio.getByRole('link',{name:'Desktop reply (plain text only)',exact:true});
 assert.equal(await fallback.isVisible(),false);
 await studio.getByText('Other reply options',{exact:true}).click();
 const preparedReply=new URL(await fallback.getAttribute('href'));
 assert.equal(preparedReply.pathname,'local@example.org');
 assert.match(preparedReply.searchParams.get('subject'),/^Re: New deadline/);
 const replyBody=preparedReply.searchParams.get('body');
 for(const expected of ['Dear Test,','[Write your response here]','Kynetra Support Team','Important information'])assert.ok(replyBody.includes(expected),expected);
 assert.equal(preparedReply.searchParams.has('bcc'),false);
 await studio.getByRole('button',{name:'Resolve',exact:true}).click();await studio.getByText('No messages in this view.').waitFor();
 await enter('analytics');await click('#report-load');await studio.getByText(/Studio first-party counts \(UTC dates\)/).waitFor();assert.match(await studio.locator('#report-summary').innerText(),/currently disabled.*does not establish zero visitors.*Vercel Web Analytics is a separate source/);
 await enter('pages');await studio.locator('#page-key').selectOption('privacy');await studio.waitForFunction(()=>document.querySelector('#page-title').value==='Privacy policy');
 await fill('#page-heading','Reader information');await fill('#page-body','First version <script>ignored</script>');await click('#save-page');await until('Page draft saved');
 await go('/privacy');assert.equal(await reader.getByText('Reader information').count(),0);
 await click('#publish-page');await until('Page published');await go('/privacy');await reader.getByText('First version <script>ignored</script>').waitFor();
 await studio.locator('#page-revisions button').last().click();assert.equal(await studio.locator('#page-heading').inputValue(),'Privacy policy');
 await enter('seo');await studio.locator('#seo-summary strong').first().waitFor();assert.equal(await studio.locator('#seo-summary strong').nth(1).innerText(),'1');
 await studio.locator('#search-file').setInputFiles({name:'Queries.csv',mimeType:'text/csv',buffer:Buffer.from('Top queries,Clicks,Impressions,CTR,Position\n"river, ecology",3,20,15%,2.5')});
 await studio.getByText('15.00%',{exact:true}).waitFor();
 await click('#search-clear');assert.equal(await studio.locator('#search-output').innerText(),'');
 const {makeSnapshot}=await import('../lib/web-recovery.js');const snap=await makeSnapshot(server.db.query);
 assert.equal(snap.tables.opportunities.length,1);assert.equal(snap.tables.editorial_pages.length,1);assert.equal(snap.tables.campaigns.length,1);assert.ok(!snap.tables.enquiries);
 for(const path of ['/','/contact','/search','/archive/','/privacy','/categories','/unavailable']){
  await go(path);assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path);
 }
 assert.deepEqual(errors,[]);console.log(engine+' notification, draft visibility, ads, contact, page revisions, SEO and snapshot passed.');
}finally{await browser.close();await server.close()}
