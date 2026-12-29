import { testServer } from './test-server.mjs';
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { catalog } from '../lib/catalog.js';
import { paletteCSS } from '../lib/brand-theme.js';
const engine = process.env.ENGINE || 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch({
  executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
});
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
  for (const c of catalog.filter((c) => c.tool && c.tool !== 'pyq')) {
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
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
