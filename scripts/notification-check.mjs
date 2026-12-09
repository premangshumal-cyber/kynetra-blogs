import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdtemp,open,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {testServer} from './test-server.mjs';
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
 await form.locator('[name=state]').selectOption('published');await form.getByRole('button',{name:'Save notification'}).click();await studio.getByText('Notification saved.',{exact:true}).first().waitFor();
 const reader=await browser.newPage({viewport:{width:390,height:840}});
 await reader.goto(server.url+'/notifications?q=glaciology');await reader.getByRole('link',{name:'Isolated doctoral fellowship'}).click();
 assert.match(await reader.locator('h1').innerText(),/doctoral fellowship/);
 const url=await reader.getByText('Official notification PDF',{exact:true}).getAttribute('href');
 assert.equal((await reader.request.get(server.url+url)).status(),200);
 await reader.goto(server.url);assert.ok(await reader.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await studio.getByRole('checkbox',{name:'Select Isolated doctoral fellowship'}).check();
 await studio.locator('#selection-closes').fill('2001-02-01');
 studio.once('dialog',dialog=>dialog.accept());
 await studio.getByRole('button',{name:'Apply to selection'}).click();
 await studio.locator('#notice-list button').filter({hasText:'archived'}).waitFor();
 await reader.goto(server.url+'/archive');await reader.getByRole('link',{name:'Isolated doctoral fellowship'}).waitFor();
 assert.deepEqual(errors,[]);console.log('Browser PDF upload, extraction, search, publish, archive and mobile layout passed.');
}finally{await browser.close();await server.close();await rm(tmp,{recursive:true,force:true})}
