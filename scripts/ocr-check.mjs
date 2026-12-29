// Independent hosted-asset smoke test; never visits a production service or database.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const workerCsp = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'";
const requests = [];
const server = http.createServer(async (req,res) => {
  const pathname = new URL(req.url,'http://localhost').pathname;
  requests.push([req.method,pathname]);
  res.setHeader('Content-Security-Policy',pathname === '/ocr-assets/v7/worker.min.js' ? workerCsp : csp);
  res.setHeader('X-Content-Type-Options','nosniff');
  if (pathname === '/') {
    res.setHeader('Content-Type','text/html');
    return res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/kx.css"><section class="kx"><article id="bench"></article></section><script type="module" src="/entry.js"></script>');
  }
  if (pathname === '/entry.js') { res.setHeader('Content-Type','text/javascript'); return res.end("import {start} from '/ocr.js'; start();"); }
  if (!/^\/(?:ocr(?:-job)?\.js|kx\.css|ocr-assets\/v7\/[\w.-]+)$/.test(pathname)) { res.statusCode=404; return res.end(); }
  try {
    res.setHeader('Content-Type',pathname.endsWith('.js') ? 'text/javascript' : pathname.endsWith('.css') ? 'text/css' : 'application/octet-stream');
    res.end(await readFile('public'+pathname));
  } catch {res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try {
  const engine=process.env.ENGINE||'chromium';
  browser=await {chromium,firefox,webkit,edge:chromium}[engine].launch(engine==='edge'?{channel:'msedge'}:{executablePath:engine==='chromium'?process.env.CHROMIUM_PATH:undefined});
  const width=Number(process.env.WIDTH||320);
  const context=await browser.newContext({viewport:{width,height:740},acceptDownloads:true});
  const bad=[];
  context.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))bad.push(r.url());});
  await context.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
  const p=await context.newPage();
  p.on('pageerror',e=>bad.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))bad.push(m.text());});
  await p.goto(base);
  const sample=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=900;c.height=360;const g=c.getContext('2d');
    g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='48px Arial';
    ['APPLICATION FORM','Name: Jane Example','Reference 12345'].forEach((s,i)=>g.fillText(s,35,85+100*i));
    return c.toDataURL('image/png').split(',')[1];
  });
  assert.equal(requests.filter(([,u])=>u.startsWith('/ocr-assets/')).length,0,'engine must remain lazy');
  await p.setInputFiles('#ocr-pick',{name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(sample,'base64')});
  await p.getByText('Ready to recognise text.').waitFor();
  await p.click('#ocr-go'); await p.click('#ocr-cancel');
  await p.getByText('Cancelled.',{exact:true}).waitFor();
  assert.equal(await p.locator('#ocr-results').isVisible(),false);
  const start=Date.now();await p.click('#ocr-go');
  await p.getByText('Recognition complete.',{exact:false}).waitFor({timeout:120000});
  const text=await p.inputValue('#ocr-text');
  assert.match(text,/APPLICATION FORM/i);assert.match(text,/Jane Example/i);assert.match(text,/12345/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.fill('#ocr-text','Corrected text');
  const download=await Promise.all([p.waitForEvent('download'),p.click('#ocr-download')]);
  assert.equal(download[0].suggestedFilename(),'kynetra-recognised-text.txt');
  assert.equal(await readFile(await download[0].path(),'utf8'),'Corrected text');
  await p.click('#ocr-clear');
  assert.equal(await p.inputValue('#ocr-text'),'');assert.equal(await p.locator('#ocr-preview').isVisible(),false);
  assert.equal(await p.locator('#ocr-results').isVisible(),false);
  await p.setInputFiles('#ocr-pick',{name:'spoof.png',mimeType:'image/png',buffer:Buffer.from('<svg></svg>')});
  await p.getByText(/Unsupported|damaged/).waitFor();
  assert.ok(await p.locator('#ocr-go').isDisabled());
  assert.ok(requests.some(([,u])=>u.endsWith('/eng.traineddata.gz')));
  assert.equal(requests.filter(([m])=>m!=='GET').length,0);
  assert.deepEqual(bad,[]);
  console.log(engine,'OCR completed in',Date.now()-start,`ms at ${width}px; exact words, edited UTF-8 download, cancellation, malformed input, no external requests or uploads verified.`);
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
