import { testServer } from './test-server.mjs';
import { chromium, firefox, webkit } from 'playwright-core';
import { createRequire } from 'node:module';
import { catalog } from '../lib/catalog.js';
import { paletteCSS } from '../lib/brand-theme.js';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url),
  engine = process.env.ENGINE || 'chromium';
const browser = await { chromium, firefox, webkit, edge: chromium }[
  engine
].launch(
  engine === 'edge'
    ? { channel: 'msedge' }
    : {
        executablePath:
          engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
      },
);
const server = await testServer();
const failures = [];
try {
  const p = await browser.newPage();
  for (const theme of ['blue', 'red']) {
    await p.unroute('**/brand-palette');
    await p.route('**/brand-palette', (r) =>
      r.fulfill({ contentType: 'text/css', body: paletteCSS(theme) || ' ' }),
    );
    for (const width of [320, 1366]) {
      await p.setViewportSize({ width, height: 850 });
      for (const path of [
        '/explore/',
        ...catalog.filter((c) => c.tool).map((c) => c.path),
      ]) {
        console.log(theme, width, path);
        await p.goto(server.url + path);
        if (!['/explore/', '/explore/pyq/'].includes(path))
          await p.locator('#bench input:visible').first().waitFor();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${theme} ${width} ${path} overflows`,
        );
        await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const result = await p.evaluate(
          async () =>
            await axe.run('.kx', {
              runOnly: {
                type: 'tag',
                values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
              },
            }),
        );
        for (const v of result.violations)
          failures.push({
            theme,
            width,
            path,
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => n.target),
          });
      }
    }
  }
  console.log(engine, 'accessibility scan', JSON.stringify(failures));
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
  await server.close();
}
