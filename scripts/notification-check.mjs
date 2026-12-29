import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdtemp,open,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {testServer} from './test-server.mjs';
import {changeTerm,saveNotice} from '../lib/opportunities.js';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
const server=await testServer(),tmp=await mkdtemp(join(tmpdir(),'kynetra-pdf-'));
try{
 const studio=await browser.newPage();
 const errors=[];studio.on('pageerror',e=>errors.push(e.message));
 const fixture=await browser.newPage();await fixture.setContent('<p>Official research fellowship in glaciology</p>');const pdf=await fixture.pdf();await fixture.close();
 await studio.goto(server.url+'/studio');
 await studio.locator('#token').fill(server.secret);await studio.locator('#connect').click();
 await studio.getByRole('button',{name:'Notifications',exact:true}).click();
 await studio.locator('#notice-new').click();const form=studio.locator('#notice-form');
 await form.locator('[name=title]').fill('Isolated doctoral fellowship');
 await form.locator('[name=description]').fill('Research funding for a doctoral candidate.');
 let upload={name:'official.pdf',mimeType:'application/pdf',buffer:pdf};
 if(process.argv.includes('--maximum')){
  const pos=pdf.lastIndexOf('startxref'),path=join(tmp,'maximum.pdf'),fd=await open(path,'w');
  const block=Buffer.alloc(1024*1024,32);let left=200*1024*1024-pdf.length;
  try{await fd.write(pdf.subarray(0,pos));while(left){const size=Math.min(left,block.length);await fd.write(block.subarray(0,size));left-=size}await fd.write(pdf.subarray(pos))}finally{await fd.close()}
  upload=path;
 }
 await form.locator('[name=file]').setInputFiles(upload);
 await studio.waitForFunction(()=>document.querySelector('[name=extracted_text]').value.includes('glaciology'),{},{timeout:180000});
 await form.locator('#notice-verified').check();await form.locator('#notice-publish').click();await studio.getByText('Notification published or scheduled.',{exact:true}).first().waitFor();
 const reader=await browser.newPage({viewport:{width:390,height:840}});
 await reader.goto(server.url+'/notifications?q=glaciology');await reader.getByRole('link',{name:'Isolated doctoral fellowship'}).click();
 assert.match(await reader.locator('h1').innerText(),/doctoral fellowship/);
 const url=await reader.getByRole('link',{name:'Read the notification PDF'}).getAttribute('href');
 assert.equal((await reader.request.get(server.url+url)).status(),200);
 await reader.goto(server.url);assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await studio.getByRole('checkbox',{name:'Select Isolated doctoral fellowship'}).check();
 await studio.locator('#selection-closes').fill('2001-02-01');
 studio.once('dialog',dialog=>dialog.accept());
 await studio.getByRole('button',{name:'Apply to selection'}).click();
 await studio.locator('#notice-list .tag').filter({hasText:'Closed'}).waitFor();
 await reader.goto(server.url+'/archive');await reader.getByRole('link',{name:'Isolated doctoral fellowship'}).waitFor();

 // Test the actual public finder and main search with published fixtures.
 const term=async(kind,name)=>(await server.db.transaction(q=>changeTerm(q,{kind,name}))).find(t=>t.kind===kind&&t.name===name).id;
 const admin={id:null,role:'administrator'};
 const climate=await term('subject','Climate Science'),atmosphere=await term('subject','Atmospheric Science'),earth=await term('subject','Earth Sciences'),ocean=await term('subject','Ocean Science'),law=await term('subject','Law'),nta=await term('institution','National Testing Agency');
 const save=(title,terms,kind='project',metadata={})=>server.db.transaction(q=>saveNotice(q,{title,kind,description:'Official test notice.',source_url:'https://example.edu/test.pdf',state:'published',terms,metadata},admin));
 await save('Climate Science example fellowship',[climate]);await save('Atmospheric Science example project',[atmosphere]);await save('Earth science example project',[earth]);await save('Ocean science example project',[ocean]);await save('Unrelated law example',[law]);
 await save('National Testing Agency example examination',[nta],'exam',{exam_group:'other',exam_name:'Example examination'});
 const searchReader=await browser.newPage({viewport:{width:1280,height:900}}),searchErrors=[];
 searchReader.on('pageerror',e=>searchErrors.push(e.message));
 await searchReader.goto(server.url+'/research-projects/');
 const finder=searchReader.locator('#subject-filter');
 await finder.fill('climate science');
 await searchReader.waitForFunction(()=>document.querySelector('#subject-search-status')?.textContent.includes('matching subjects'));
 const first=searchReader.locator('#subject-links li:not([hidden]) .subject-name').first();
 assert.equal(await first.textContent(),'Climate Science');
 const visibleNames=()=>searchReader.locator('#subject-links li:not([hidden]) .subject-name').allTextContents();
 assert.ok((await visibleNames()).includes('Atmospheric Science'));assert.ok(!(await visibleNames()).includes('Law'));
 await finder.fill('geology');
 await searchReader.waitForFunction(()=>[...document.querySelectorAll('#subject-links li:not([hidden]) .subject-name')].some(x=>x.textContent==='Ocean Science'));
 assert.ok((await visibleNames()).includes('Earth Sciences'));assert.ok(!(await visibleNames()).includes('Law'));
 await finder.fill('');await searchReader.waitForFunction(()=>document.querySelectorAll('#subject-links li:not([hidden])').length>100);
 await searchReader.goto(server.url);
 const mainSearch=searchReader.locator('form.search');
 assert.match(await mainSearch.locator('[name=q]').getAttribute('placeholder'),/^AI Search/);
 assert.equal(await mainSearch.locator('.ai-search span').textContent(),'Search');
 assert.equal(await searchReader.locator('.discovery-links [data-example]').count(),5);
 assert.equal(await mainSearch.locator('[name=kind]').inputValue(),'');
 const samples=searchReader.locator('.discovery-examples');
 assert.equal(await samples.isVisible(),false);
 await mainSearch.locator('[name=q]').click();
 assert.ok(await samples.isVisible());
 await mainSearch.locator('[name=q]').press('Escape');
 assert.equal(await samples.isVisible(),false);
 await mainSearch.locator('[name=q]').click();
 assert.ok(await samples.isVisible());
 await mainSearch.locator('[name=q]').fill('NTA');
 assert.equal(await samples.isVisible(),false);
 await mainSearch.getByRole('button',{name:'Search',exact:true}).click();
 await searchReader.getByRole('link',{name:/National Testing Agency example examination/}).waitFor();
 await searchReader.goto(server.url+'/research-projects/?q=climate%20science');
 const resultTitles=await searchReader.locator('.notice-entry .t').allTextContents();
 assert.equal(resultTitles[0],'Climate Science example fellowship');assert.ok(resultTitles.includes('Atmospheric Science example project'));
 assert.ok(await searchReader.getByText('Related subject match',{exact:true}).first().isVisible());
 assert.ok(!(resultTitles.includes('Unrelated law example')));
 // The examples explicitly start a new category/state search; current form filters cannot silently constrain them.
 for(const width of [390,1280]){
  await searchReader.setViewportSize({width,height:900});
  await searchReader.goto(server.url+'/phd-admissions/');
  await searchReader.locator('form.search input[name=q]').click();
  const example=searchReader.getByRole('link',{name:'Government jobs for MSc graduates',exact:true});
  await example.waitFor();
  await Promise.all([searchReader.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')==='Government jobs for MSc graduates'),example.click()]);
  assert.equal(new URL(searchReader.url()).searchParams.has('kind'),false);
 }
 await searchReader.close();assert.deepEqual(searchErrors,[]);
 console.log('Smart search browser checks passed: subject aliases, related subjects, exact-first ranking, global acronym search and irrelevant result exclusion.');


 // Desktop and mobile portal geometry: use the viewport, keep shared edges,
 // preserve readable details and ensure search controls never overflow.
 const layoutReader=await browser.newPage();
 for(const width of [320,390,768,900,1024,1100,1280,1360,1366,1440,1536,1920]){
  await layoutReader.setViewportSize({width,height:900});
  await layoutReader.goto(server.url+'/research-projects/');
  if(width<768)await layoutReader.locator('.mp-filter').waitFor();
  else assert.equal(await layoutReader.locator('.mp-nav').count(),0);
  const m=await layoutReader.evaluate(()=>{
   const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,right:r.right,w:r.width,y:r.y}};
   const controls=[...document.querySelectorAll('form.search > *, .mp-filter')].filter(x=>x.getClientRects().length).map(x=>{const r=x.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,h:r.height}});
   return {header:rect('header .logo'),main:rect('.hero h1'),form:rect('.searchbar'),layout:rect('.layout'),footer:rect('footer .wrap > span'),sidebar:rect('.subj'),list:rect('.layout > :last-child'),controls,overflow:document.documentElement.scrollWidth-innerWidth,viewport:innerWidth};
  });
  assert.ok(m.overflow<=1,'Horizontal overflow at '+width+': '+JSON.stringify(m));
  assert.ok(Math.abs(m.header.x-m.main.x)<=1&&Math.abs(m.footer.x-m.main.x)<=1,'Shared left alignment at '+width);
  assert.ok(Math.abs(m.form.x-m.main.x)<=1&&Math.abs(m.form.w-m.main.w)<=1,'Search alignment at '+width);
  assert.ok(Math.abs(m.layout.right-m.main.right)<=1,'List alignment at '+width);
  assert.ok(m.controls.every(c=>c.x>=m.main.x-1&&c.right<=m.main.right+1),'Search controls within shell at '+width);
  if(width>=1280){
   assert.ok(Math.abs(m.main.w-(Math.min(width,1920)-2*Math.max(16,Math.min(32,width*.018))))<=1,'Desktop shell too narrow at '+width);
   assert.ok(m.list.x>m.sidebar.right&&m.list.w>m.sidebar.w*2,'Desktop sidebar/list proportions at '+width);
   assert.ok(m.controls.every(c=>Math.abs(c.y-m.controls[0].y)<=1&&Math.abs(c.h-44)<=1),'Desktop search control alignment at '+width);
  }
  console.log('Portal layout '+width+'px: '+Math.round(m.main.w)+'px content; '+Math.round(m.main.x)+'px gutter; overflow '+m.overflow);
 }
 // Phone-only controls must work across navigation and detach when switching
 // back to a desktop viewport, including while a modal is open.
 await save('First doctoral intake',[],'phd');
 await save('Second doctoral intake',[],'phd');
 await server.db.transaction(q=>saveNotice(q,{title:'Kerala recruitment',kind:'state',region:'Kerala',description:'Official test notice.',source_url:'https://example.edu/state.pdf',state:'published',terms:[],metadata:{}},admin));
 const homeLinks=()=>layoutReader.locator('.layout[data-home] .list a.t').evaluateAll(links=>links.map(a=>a.pathname));
 const feedRequests=[];
 layoutReader.on('request',r=>{if(new URL(r.url()).pathname==='/search')feedRequests.push(r.url());});
 await layoutReader.goto(server.url+'/');
 const desktop=await homeLinks();
 assert.equal(desktop.length,2);
 assert.equal(await layoutReader.locator('.layout .list [data-kind=phd]').count(),2);
 await layoutReader.setViewportSize({width:390,height:844});
 const mark=layoutReader.locator('.layout[data-home] .mp-bookmark').first();
 await mark.waitFor();
 assert.deepEqual(await homeLinks(),desktop);
 assert.equal(await layoutReader.locator('.mp-shortcuts > *').count(),4);
 await mark.click();
 await layoutReader.reload();
 await mark.waitFor();
 assert.deepEqual(await homeLinks(),desktop);
 assert.deepEqual(feedRequests,[]);
 assert.equal(await mark.getAttribute('aria-pressed'),'true');
 await layoutReader.locator('.mp-nav [data-saved]').click();
 await layoutReader.locator('.mp-saved-row button').click();
 assert.equal(await mark.getAttribute('aria-pressed'),'false');
 await layoutReader.keyboard.press('Escape');
 await layoutReader.locator('.mp-filter').click();
 assert.equal(await layoutReader.locator('.mp-grid input').count(),8);
 assert.equal(await layoutReader.locator('.mp-grid input:checked').inputValue(),'phd');
 assert.equal(await layoutReader.locator('.mp-sort input:checked').inputValue(),'closing');
 await layoutReader.locator('.mp-grid input[value=project]').check();
 await layoutReader.locator('.mp-field [name=subject_name]').selectOption('Climate Science');
 await layoutReader.locator('.mp-sort [value=closing]').check();
 await layoutReader.locator('.mp-apply [type=submit]').click();
 await layoutReader.locator('.mp-bookmark').first().waitFor();
 assert.deepEqual(await layoutReader.locator('.list a.t').allTextContents(),['Climate Science example fellowship']);
 await layoutReader.locator('.mp-nav [data-explore]').click();
 await layoutReader.locator('.mp-apply [type=reset]').click();
 assert.equal(await layoutReader.locator('.mp-grid input:checked').inputValue(),'');
 await layoutReader.setViewportSize({width:980,height:850});
 await layoutReader.locator('.mp-nav').waitFor({state:'detached'});
 assert.equal(await layoutReader.locator('dialog[open]').count(),0);
 await layoutReader.locator('.layout .subj #subject-filter').waitFor();
 await layoutReader.close();

 // Additive public experience: card activation, TOC, scroll controls, search,
 // no-JS fallback and offline reading in a fresh browser context.
 const tomorrow=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
 await server.db.transaction(q=>saveNotice(q,{title:'Experience test recruitment',kind:'central',description:Array.from({length:28},(_,i)=>'Public notice paragraph '+i+' with verified official application information.').join('\n\n'),source_url:'https://example.edu/apply',closes:tomorrow,state:'published',terms:[],metadata:{}},admin));
 const context=await browser.newContext({viewport:{width:375,height:720},reducedMotion:'reduce'});
 try{
  const page=await context.newPage(),experienceErrors=[];page.on('pageerror',e=>experienceErrors.push(e.message));
  await page.goto(server.url+'/notifications?kind=central');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.reload();
  const card=page.locator('.notice-entry').filter({hasText:'Experience test recruitment'}).first();
  await card.waitFor();
  const target=await card.locator('a.t').getAttribute('href');
  await card.locator('.d').scrollIntoViewIfNeeded();
  const tile=await card.locator('.d').boundingBox();assert.ok(tile);
  await page.mouse.click(tile.x+tile.width/2,tile.y+tile.height/2);
  await page.waitForURL('**'+target);
  await page.locator('.on-this-page a[href="#key-facts"]').waitFor();
  assert.equal(await page.locator('#sticky-deadline').count(),1);
  await page.evaluate(()=>window.scrollTo(0,Math.min(700,document.documentElement.scrollHeight-innerHeight)));
  await page.locator('#sticky-deadline').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // The footer must stay clickable above the notice actions and mobile navigation.
  for(const width of [375,1440]){
   await page.setViewportSize({width,height:720});
   // The media query listener mounts or removes the dock asynchronously.
   // Measure the scroll height only after that layout change has finished.
   await page.locator('.mp-nav').waitFor({state:width<768?'visible':'detached'});
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   await page.waitForFunction(()=>scrollY>400 && scrollY+innerHeight>=document.documentElement.scrollHeight-1);
   assert.equal(await page.locator('#back-to-top').count(),0);
   for(const path of ['/privacy','/terms']){
    const link=page.locator('footer a[href="'+path+'"]');
    assert.ok(await link.evaluate(a=>{
     const r=a.getBoundingClientRect();
     return a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),path+' footer link covered at '+width);
   }
  }
  await page.setViewportSize({width:375,height:720});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.waitForFunction(()=>scrollY===0);
  await page.locator('#sticky-deadline').waitFor({state:'hidden'});
  await page.reload();
  await page.waitForFunction(async()=>!!await caches.match(location.href));
  await context.setOffline(true);
  await page.reload();
  await page.getByText(/Offline saved copy/).waitFor();
  await context.setOffline(false);
  await page.goto(server.url+'/notifications?kind=central');
  await page.evaluate(()=>{window.__experienceNavigationMarker=1});
  await page.locator('form.search [name=q]').fill('Experience test recruitment');
  await page.locator('form.search button').click();
  await page.waitForFunction(()=>new URLSearchParams(location.search).get('q')==='Experience test recruitment'&&!document.querySelector('form.search[aria-busy=true]'));
  await page.locator('.notice-entry a.t').filter({hasText:'Experience test recruitment'}).waitFor();
  assert.equal(await page.evaluate(()=>window.__experienceNavigationMarker),1,'Search should enhance uncomplicated listings without full navigation');
  assert.deepEqual(experienceErrors,[]);
 }finally{await context.close()}
 const noJs=await browser.newContext({javaScriptEnabled:false,viewport:{width:720,height:800}});
 try{
  const page=await noJs.newPage();await page.goto(server.url+'/notifications?kind=central');
  await page.locator('form.search [name=q]').fill('Experience test recruitment');
  await page.locator('form.search button').click();
  await page.locator('.notice-entry a.t').filter({hasText:'Experience test recruitment'}).waitFor();
  await page.locator('.notice-entry a.t').filter({hasText:'Experience test recruitment'}).click();
  await page.locator('.on-this-page a[href="#key-facts"]').waitFor();
 }finally{await noJs.close()}
 console.log('Experience checks passed: reduced motion, scrolling, full-card navigation, sticky CTA, progressive search, offline copy and no-JS fallback.');

 assert.deepEqual(errors,[]);console.log('Browser PDF upload, extraction, search, publish, archive and mobile layout passed.');
}finally{await browser.close();await server.close();await rm(tmp,{recursive:true,force:true})}
