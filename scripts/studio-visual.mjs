import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const [original,out]=process.argv.slice(2);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
await mkdir(out,{recursive:true});
const hashes=[];
try{
 for(const [n,checkout] of [original,'.'].entries()){
  const cwd=process.cwd();const root=resolve(checkout);
  const {testServer}=await import(pathToFileURL(resolve(root,'scripts/test-server.mjs')));
  process.chdir(root);const server=await testServer();
  try{
   for(const [w,h] of [[1280,800],[390,844]])for(const theme of ['light','dark']){
    const ctx=await browser.newContext({viewport:{width:w,height:h},colorScheme:theme,serviceWorkers:'block'});
    const page=await ctx.newPage();await page.goto(server.url+'/studio');await page.evaluate(()=>document.fonts.ready);
    const save=async key=>{const bytes=await page.screenshot({animations:'disabled'});await writeFile(resolve(cwd,out,n+'-'+w+'-'+theme+'-'+key+'.png'),bytes);hashes.push({n,w,theme,key,hash:createHash('sha256').update(bytes).digest('hex')})};
    await save('signin');await page.locator('#token').fill(server.secret);await page.locator('#connect').click();
    await page.getByRole('button',{name:'Notifications',exact:true}).click();await page.locator('#notice-new').waitFor();await save('notifications');
    await page.locator('#notice-new').click();await page.locator('#notice-form').waitFor();await save('editor');
    await ctx.close();
   }
  }finally{await server.close();process.chdir(cwd)}
 }
}finally{await browser.close()}
const base=hashes.filter(x=>!x.n),candidate=hashes.filter(x=>x.n);
const changed=base.filter((r,i)=>candidate[i].hash!==r.hash).map(({w,theme,key})=>({w,theme,key}));
console.log(JSON.stringify({pairs:base.length,identical:base.length-changed.length,changed}));
if(changed.length)process.exitCode=1;
