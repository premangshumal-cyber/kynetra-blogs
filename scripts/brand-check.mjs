import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {testServer} from './test-server.mjs';
const baseline=process.argv.includes('--baseline');
const root=process.env.BRAND_SHOTS||'brand-shots';
await mkdir(root,{recursive:true});
const app=await testServer(),browser=await chromium.launch({args:['--disable-gpu','--disable-skia-runtime-opts','--force-color-profile=srgb']});
// Verify the actual layout and paint values exactly. Skia can round individual
// coverage samples differently on the subject input's curved left border.
const signature=()=>Array.from(document.querySelectorAll('body *'),node=>{
 const s=getComputedStyle(node),r=node.getBoundingClientRect();
 return [node.localName,r.x,r.y,r.width,r.height,s.color,s.backgroundColor,
  s.backgroundImage.startsWith('url(')?'image':s.backgroundImage,s.borderColor,
  s.borderRadius,s.fontSize,s.fontFamily,s.fontWeight,s.boxShadow,s.filter];
});
async function compare(page,width,shot){
 const key=root+'/styles-'+width+'.json';
 const actual=JSON.stringify(await page.evaluate(signature));
 if(baseline)return writeFile(key,actual);
 if(actual!==await readFile(key,'utf8'))throw Error('Computed style or geometry change at '+width);
 const expected=await readFile(root+'/base-'+width+'.png');
 if(shot.equals(expected))return true;
 const result=await page.evaluate(async images=>{
  const pixels=await Promise.all(images.map(async src=>{
   const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();
   const canvas=document.createElement('canvas');
   canvas.width=img.width;canvas.height=img.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
   return ctx.getImageData(0,0,img.width,img.height).data;
  }));
  const rect=document.querySelector('#subject-filter')?.getBoundingClientRect();
  const [a,b]=pixels;
  let changes=0;
  for(let i=0;i<a.length;i+=4){
   const delta=Math.max(...a.subarray(i,i+4).map((_,j)=>Math.abs(a[i+j]-b[i+j])));
   if(!delta)continue;
   const x=i/4%innerWidth,y=Math.floor(i/4/innerWidth);
   if(!rect||delta>1||x<rect.left-1||x>rect.left+5||y<rect.top||y>rect.bottom||
      Math.min(y-Math.round(rect.top),Math.round(rect.bottom)-y)>10)return {ok:false,x,y,delta};
   changes++;
  }
  return {ok:a.length===b.length&&changes<=8,changes};
 },[expected.toString('base64'),shot.toString('base64')]);
 console.log('Blue pixel comparison',width,result);
 return result.ok;
}
try{
 const id='ff10f63f-69a4-4e64-b31c-4382c81555bb';
 await app.db.query("INSERT INTO opportunities(id,title,kind,description,state,publish_at,source_url) VALUES($1,'Ecology fellowship','phd','Isolated test notice','published',now()-interval '1 day','https://example.org/apply')",[id]);
 const page=await browser.newPage({colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block'});
 const inspect=async (screen,path,width,red=false)=>{
  await screen.setViewportSize({width,height:850});
  const t=Date.now();
  const response=await screen.goto(app.url+path,{waitUntil:'networkidle'});
  assert.equal(response.status(),path==='/missing'?404:200,path);
  await screen.evaluate(()=>document.fonts.ready);
  const result=await screen.evaluate(()=>({
   brand:getComputedStyle(document.documentElement).getPropertyValue('--brand').trim(),
   width:document.documentElement.scrollWidth,
   domMs:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd
  }));
  console.log(path,width,result.brand,'DOM ms',Math.round(result.domMs),'settled ms',Date.now()-t);
  assert.equal(result.brand,red?'#b20e25':'#2447c0');
  assert.ok(result.width<=width,'overflow '+path+' '+width);
 };
 const sizes=[320,360,361,390,600,601,640,641,720,767,768,820,900,901,1000,1001,1024,1100,1101,1280,1440,1920];
 const snap=async (name,width)=>{
  const file=root+'/'+name+'-'+width+'.png';
  return page.screenshot({path:file,animations:'disabled',caret:'hide'});
 };
 const differences=[];
 // Capture the actual navigation in its own browser context. Comparing a
 // second paint after removing a link can change antialiasing on adjacent
 // controls. For the existing UI comparison omit only the new link before paint.
 if(!baseline){
  const actual=await browser.newPage({colorScheme:'light',reducedMotion:'reduce',serviceWorkers:'block'});
  for(const width of sizes){
   await inspect(actual,'/',width);
   const link=actual.locator('header.site nav a[href="/explore/"]');
   assert.equal(await link.textContent(),'Explore More');
   if(width>=768)await link.waitFor({state:'visible'});
   else assert.equal(await actual.locator('.mp-links a[href="/explore/"]').count(),1);
   await actual.screenshot({path:root+'/with-explore-'+width+'.png',animations:'disabled',caret:'hide'});
  }
  await actual.close();
 }
 const normalise=async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace(/<a href="\/explore\/"[^>]*>Explore More<\/a>/g,'');
  await route.fulfill({response,body});
 };
 const homeRequests=url=>url.pathname==='/'||url.pathname==='/mobile-portal.js';
 await page.route(homeRequests,normalise);
 for(const width of sizes){
  await inspect(page,'/',width);
  const shot=await snap(baseline?'base':'blue',width);
  const equal=await compare(page,width,shot);
  if(!baseline&&!equal)differences.push(width);
 }
 await page.unroute(homeRequests,normalise);
 if(!baseline){
  const studio=await browser.newPage();
  await studio.goto(app.url+'/studio');
  await studio.fill('#token',app.secret);await studio.click('#connect');
  await studio.locator('#metrics strong').first().waitFor();
  await studio.click('[data-page=designer]');
  await studio.check('[name=brand-theme][value=red]');
  await studio.click('#brand-save');
  await studio.getByText('Theme draft saved',{exact:true}).first().waitFor();
  await inspect(page,'/',390);
  await studio.locator('#brand-picker').screenshot({path:root+'/studio.png'});
  await studio.click('#brand-publish');
  await studio.getByText('Brand theme published',{exact:true}).first().waitFor();
  for(const width of [390,768,1366]){
   for(const path of ['/','/notification/'+id,'/phd-admissions/','/research-projects/','/state-government-jobs/','/central-government-jobs/','/exams/','/admit-cards/','/merit-lists/','/search?q=test','/archive/','/about','/contact','/privacy','/categories','/missing']){
    await inspect(page,path,width,true);
    if(path==='/')await snap('red',width);
   }
  }
  const desktop=await browser.newPage({isMobile:true,viewport:{width:1024,height:768},deviceScaleFactor:2});
  await inspect(desktop,'/',1024,true);
  assert.equal(await desktop.locator('body[data-mobile]').count(),0);
  await desktop.keyboard.press('Tab');
  assert.ok(await desktop.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle!=='none'));
  const cached=await browser.newPage();
  await cached.goto(app.url+'/');
  await cached.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await cached.reload({waitUntil:'networkidle'});
  await cached.waitForFunction(async()=>!!await caches.match(location.href));
  await cached.context().setOffline(true);
  await cached.reload();
  assert.match(await cached.locator('body').innerText(),/Offline saved copy/);
  assert.equal(await cached.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()),'#b20e25');
  await cached.context().setOffline(false);
  const fresh=await browser.newPage({javaScriptEnabled:false,colorScheme:'light'});
  await inspect(fresh,'/',1024,true);await inspect(fresh,'/contact',390,true);
  await fresh.emulateMedia({colorScheme:'dark'});
  assert.equal(await fresh.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()),'#ffadb4');
  await studio.click('#brand-previous');await studio.locator('[name=brand-theme][value=blue]:checked').waitFor();
  await studio.click('#brand-publish');
  await studio.waitForFunction(()=>document.querySelector('#brand-state').textContent.startsWith('Live · Classic'));
  await inspect(page,'/',390);
  await inspect(cached,'/',390);
  await inspect(cached,'/about',390);
  assert.deepEqual(differences,[],'Blue changed at '+differences);
 }
}finally{await browser.close();await app.close()}
