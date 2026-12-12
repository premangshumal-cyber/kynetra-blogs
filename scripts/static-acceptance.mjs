import {chromium} from 'playwright-core';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [ports,output]=process.argv.slice(2);
const {reference,staging}=JSON.parse(await readFile(ports,'utf8'));
for(const origin of [reference,staging])assert.equal(new URL(origin).hostname,'127.0.0.1');
await mkdir(output,{recursive:true});
const xml=await (await fetch(staging+'/sitemap.xml')).text();
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const paths=['/','/notifications','/search','/archive/','/phd-admissions/','/research-projects/','/central-government-jobs/','/state-government-jobs/','/exams/','/merit-lists/','/admit-cards/','/categories','/about','/privacy','/terms','/editorial-policy','/accessibility','/advertising','/disclaimer','/contact',urls.find(u=>u.startsWith('/institutions/')),urls.find(u=>u.startsWith('/notice/')),urls.find(u=>/^\/phd-admissions\/.+\//.test(u))].filter(Boolean);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[];
try{
 for(const [width,height] of [[1280,800],[390,844]])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height},colorScheme:theme,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().method()==='GET'&&['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  const pages=await Promise.all([context.newPage(),context.newPage()]);
  for(const [i,path] of paths.entries()){
   const shots=[];
   for(const [j,base] of [reference,staging].entries()){
    const page=pages[j],res=await page.goto(base+path,{waitUntil:'networkidle'});
    assert.equal(res.status(),200,path);await page.evaluate(()=>document.fonts.ready);
    const shot=await page.screenshot({animations:'disabled'});
    const file=[i,width,theme,j].join('-')+'.png';await writeFile(join(output,file),shot);
    shots.push(createHash('sha256').update(shot).digest('hex'));
   }
   results.push({path,width,theme,identical:shots[0]===shots[1]});
  }
  await context.close();
 }
}finally{await browser.close();await writeFile(join(output,'comparison.json'),JSON.stringify(results,null,2))}
console.log(JSON.stringify({pairs:results.length,identical:results.filter(r=>r.identical).length,changed:results.filter(r=>!r.identical).map(r=>r.path)}));
