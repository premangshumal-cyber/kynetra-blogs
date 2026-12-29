import { testServer } from './test-server.mjs';
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { catalog } from '../lib/catalog.js';
import { paletteCSS } from '../lib/brand-theme.js';
const engine = process.env.ENGINE || 'chromium';
const browser = await { chromium, firefox, webkit, edge:chromium }[engine].launch(engine==='edge'?{channel:'msedge'}:{executablePath:engine==='chromium'?process.env.CHROMIUM_PATH:undefined});
const server = await testServer();
try {
  const p = await browser.newPage(),
    errors = [];
  p.setDefaultTimeout(30000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (
      r.method() !== 'GET' ||
      (!r.url().startsWith(server.url) &&
        !r.url().startsWith('blob:') &&
        !r.url().startsWith('data:'))
    )
      errors.push(r.method() + ' ' + r.url().split('?')[0]);
  });
  for (const brand of ['blue', 'red']) {
    await p.route('**/brand-palette', (r) =>
      r.fulfill({ contentType: 'text/css', body: paletteCSS(brand) || ' ' }),
    );
    for (const width of [320, 390, 430, 980, 1366]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(server.url + '/explore/');
      await p.locator('#kx-search').fill('zzzz');
      await p.getByText('No matches.', { exact: false }).waitFor();
      await p.locator('#kx-search').fill('signature');
      await p.keyboard.press('Tab');
      assert.ok(await p.locator('[data-entry]:focus').count());
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        brand + width,
      );
    }
  }
  const data = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 480;
    const g = c.getContext('2d');
    g.fillStyle = 'navy';
    g.fillRect(10, 10, 280, 400);
    return c.toDataURL().split(',')[1];
  });
  const img = {
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: Buffer.from(data, 'base64'),
  };
  const doc = await PDFDocument.create();
  doc.addPage([300, 400]).drawText('Application');
  doc.addPage([400, 300]);
  const pdf = {
    name: 'document.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  };
  for (const c of catalog.filter((c) => c.tool && !['pyq','redact','ocr'].includes(c.tool))) {
    const t = c.tool;
    await p.setViewportSize({ width: 320, height: 800 });
    await p.goto(server.url + c.path);
    const start = Date.now();
    const files =
      t === 'merge'
        ? [pdf, img]
        : ['join', 'resize'].includes(t)
          ? [img, img]
          : c.group === 'PDF tools' && t !== 'images-pdf'
            ? [pdf]
            : [img];
    await p.setInputFiles('#pick', files);
    await p.waitForFunction(
      () => document.querySelector('#msg').textContent.length > 0,
    );
    assert.match(await p.innerText('#msg'), /Ready/, t);
    if (t === 'resize') {
      await p.evaluate(() => {
        document.getElementById('go').click();
        document.getElementById('cancel').click();
      });
      assert.equal(await p.innerText('#msg'), 'Cancelled.');
      await p.fill('#width', '120');
      await p.fill('#dpi', '300');
      await p.fill('#max', '0.1');
    }
    if (t === 'compress') await p.check('#raster');
    if (t === 'background') { await p.locator('summary').click(); await p.check('#clear'); await p.fill('#background','#ffffff'); }
    if (t === 'mark') await p.check('#number');
    if (t === 'extract') await p.fill('[placeholder="e.g. 3,1-2"]', '2,1');
    await p.click('#go');
    await p.waitForFunction(
      () => !document.querySelector('#controls').disabled,
    );
    console.log(
      engine,
      t,
      Date.now() - start,
      await p.innerText('#msg'),
      errors,
    );
    assert((await p.locator('.save').count()) > 0);
    const bytes = Buffer.from(
      await p.evaluate(async () =>
        Array.from(
          new Uint8Array(
            await (
              await fetch(document.querySelector('.save').href)
            ).arrayBuffer(),
          ),
        ),
      ),
    );
    if (bytes.slice(0, 4).toString() === '%PDF') {
      const out = await PDFDocument.load(bytes);
      if (t === 'merge') assert.equal(out.getPageCount(), 3);
      if (t === 'extract') assert.equal(out.getPage(0).getWidth(), 400);
    } else assert([255, 137].includes(bytes[0]));
    if (t === 'resize') {
      assert.equal(bytes.readUInt16BE(14), 300);
      assert.match(
        await p.innerText('#results'),
        /120 × 180 px.*Outside target/,
      );
      assert.equal(await p.locator('.save').count(), 3);
      await p.fill('#width', '400');
      assert.equal(await p.locator('.save').count(), 0);
      await p.fill('#max', '20');
      await p.click('#go');
      await p.waitForFunction(
        () => !document.querySelector('#controls').disabled,
      );
      assert.match(await p.innerText('#results'), /Within target/);
      const n = await p.evaluate(
        async () =>
          (await (await fetch(document.querySelector('.save').href)).blob())
            .size,
      );
      assert.ok(n <= 20000);
    }
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  // EXIF orientation must be applied by the decoder before showing/outputting dimensions.
  const jpeg=Buffer.from(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=320;c.height=480;c.getContext('2d').fillRect(0,0,c.width,c.height);return c.toDataURL('image/jpeg').split(',')[1];}),'base64');
  const tiff=Buffer.from([73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,6,0,0,0,0,0,0,0]);
  const exif=Buffer.concat([Buffer.from('Exif\0\0'),tiff]), segment=Buffer.alloc(4);segment.writeUInt16BE(0xffe1);segment.writeUInt16BE(exif.length+2,2);
  const oriented=Buffer.concat([jpeg.subarray(0,2),segment,exif,jpeg.subarray(2)]);
  await p.goto(server.url+'/explore/resize/');await p.setInputFiles('#pick',{name:'rotated.jpg',mimeType:'image/jpeg',buffer:oriented});await p.getByText(/Ready to process/).waitFor();assert.match(await p.innerText('#files'),/480 × 320/);await p.click('#go');await p.locator('.save').first().waitFor();assert.match(await p.innerText('#results'),/480 × 320 px/);
  // A noisy image needs an actual bounded quality search, not just a target label.
  const noise=Buffer.from(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d'),d=g.createImageData(400,400);let seed=17;for(let i=0;i<d.data.length;i+=4){for(let k=0;k<3;k++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d.data[i+k]=seed>>>24;}d.data[i+3]=255;}g.putImageData(d,0,0);return c.toDataURL().split(',')[1];}),'base64');
  await p.click('#clearAll');await p.setInputFiles('#pick',{name:'noise.png',mimeType:'image/png',buffer:noise});await p.getByText(/Ready to process/).waitFor();await p.fill('#max','30');await p.click('#go');await p.locator('.save').first().waitFor();const compressed=await p.evaluate(async()=> (await(await fetch(document.querySelector('.save').href)).blob()).size);assert.ok(compressed<=30000);assert.match(await p.innerText('#results'),/Within target/);
  // Redaction creates independent pixel-only pages, not a removable overlay.
  await p.goto(server.url+'/explore/redact/');
  await p.setInputFiles('#red-file',pdf);await p.getByText('Page 1 of 2',{exact:true}).waitFor();
  await p.fill('#red-x','0');await p.fill('#red-y','0');await p.fill('#red-w','100');await p.fill('#red-h','100');
  await p.click('#red-add');await p.check('#red-confirm');await p.click('#red-go');await p.locator('#red-output a').waitFor();
  const red=await p.evaluate(async()=>{const b=await(await fetch(document.querySelector('#red-output a').href)).arrayBuffer();const {openDocument,pageCanvas}=await import('/render.js');const t=openDocument(new Uint8Array(b));try{const d=await t.promise,p=await d.getPage(1),text=await p.getTextContent(),{canvas}=await pageCanvas(d,1,1);return {pages:d.numPages,text:text.items.length,px:[...canvas.getContext('2d').getImageData(150,150,1,1).data]};}finally{await t.destroy();}});
  assert.equal(red.pages,2);assert.equal(red.text,0);assert.deepEqual(red.px,[0,0,0,255]);
  await p.click('#red-next');await p.getByText('Page 2 of 2',{exact:true}).waitFor();
  await p.goto(server.url+'/explore/resize/');await p.locator('summary').filter({hasText:'My reusable size settings'}).click();await p.fill('#width','120');await p.fill('#preset-name','Example dimensions');await p.click('#save-preset');await p.getByText('Settings saved on this browser.').waitFor();await p.fill('#width','500');await p.click('#load-preset');assert.equal(await p.inputValue('#width'),'120');await p.click('#delete-preset');await p.getByText('Saved settings deleted.').waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
