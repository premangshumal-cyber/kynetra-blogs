import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright-core';
import {testServer} from './test-server.mjs';
const engine=process.env.ENGINE||'chromium';
const browser=await {chromium,firefox,webkit,edge:chromium}[engine].launch(engine==='edge'?{channel:'msedge'}:{executablePath:engine==='chromium'?process.env.CHROMIUM_PATH:undefined});
const server=await testServer();
try{
 const page=await browser.newPage();
 for(const width of [320,390,1366]){
  await page.setViewportSize({width,height:850});
  await page.goto(server.url+'/explore/pyq/');
  await page.getByRole('link',{name:'UGC NET',exact:true}).click();
  await page.selectOption('#net-subject','UGC NET:41');
  await page.selectOption('#net-session','June 2009');
  await page.getByRole('button',{name:'Apply filters'}).click();
  const missing=page.locator('.pyq-unavailable').first();await missing.locator('summary').click();
  assert.ok(await missing.getByText('PDF not available.',{exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.selectOption('#net-subject','UGC NET:80');
  await page.getByRole('button',{name:'Apply filters'}).click();
  assert.ok((await page.locator('.pyq-entry a.save').first().getAttribute('href')).startsWith('https://'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('link',{name:'CSIR NET',exact:true}).click();
  await page.selectOption('#net-subject','CSIR NET:701');
  await page.selectOption('#net-session','December 2026');
  await page.getByRole('button',{name:'Apply filters'}).click();
  assert.match(await page.locator('.pyq-entry').first().innerText(),/Chemical Sciences/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 console.log(engine,'NET paper filters and unavailable disclosure passed at 320/390/1366 pixels.');
}finally{await browser.close();await server.close();}
