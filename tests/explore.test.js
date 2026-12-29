import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { papers, paperData, publicPapers } from '../lib/papers.js';
import { inspect, size } from '../web/pixels.js';
import { sequence } from '../web/documents.js';
import { catalog } from '../lib/catalog.js';
import { explore } from '../lib/explore.js';
test('catalogue routes are unique and render without a database', async () => {
  assert.equal(new Set(catalog.map((c) => c.path)).size, catalog.length);
  for (const c of catalog.filter((c) => c.tool && c.tool !== 'pyq')) {
    const html = await explore(c.path);
    assert.ok(html.includes('https://kynetra.in' + c.path));
    assert.ok(!html.includes('/render.js'));
  }
  assert.equal(await explore('/explore/missing/'), undefined);
});
test('reject invalid formats, excessive dimensions and bad PDF ranges', async () => {
  await assert.rejects(inspect(new Blob(['<svg></svg>'])));
  await assert.rejects(inspect(new Blob([new Uint8Array(24000001)])));
  assert.throws(() => size(4000, 4000));
  assert.throws(() => sequence('1-100000', 5));
  assert.deepEqual(sequence('2,1-2', 3), [2, 1, 2]);
});
test('isolated papers: off by default, revision checks, publication and archiving', async () => {
  const pg = new PGlite(),
    q = pg.query.bind(pg);
  const payload = {
    exam: 'Local fixture',
    board: 'Test',
    year: '2020',
    paper: '1',
    language: 'English',
    subject: 'Test',
    source: 'https://example.org/test.pdf',
    verified: '2025-01-01',
    file: 'PDF',
  };
  try {
    await pg.exec(await readFile('db/pyq.sql', 'utf8'));
    delete process.env.KYNETRA_PYQ;
    await assert.rejects(papers({ action: 'papers' }, q));
    process.env.KYNETRA_PYQ = '1';
    assert.throws(() =>
      paperData({ ...payload, source: 'javascript:alert(1)' }),
    );
    const { id } = await papers({ payload, state: 'draft' }, q);
    assert.deepEqual(await publicPapers(q), []);
    const args = { id, payload, state: 'published', revision: 1 };
    await assert.rejects(papers(args, q));
    await papers({ ...args, confirmed: true }, q);
    assert.deepEqual(await publicPapers(q), [payload]);
    await assert.rejects(papers({ ...args, state: 'archived' }, q));
    await papers({ ...args, state: 'archived', revision: 2 }, q);
    assert.deepEqual(await publicPapers(q), []);
  } finally {
    delete process.env.KYNETRA_PYQ;
    await pg.close();
  }
});

test('Vercel routes handle the catalogue and its canonical trailing slashes', async () => {
  const { rewrites } = JSON.parse(await readFile('vercel.json', 'utf8'));
  for (const end of ['', '/']) {
    for (const tool of ['', '/:tool']) {
      assert.ok(rewrites.some(r => r.source === '/explore' + tool + end &&
        r.destination === '/api/reader?route=explore' + tool));
    }
  }
});
test('PDF intake rejects explicit active actions before preview or export', async()=>{
 const {PDFDocument,PDFName}=await import('pdf-lib');const {count}=await import('../web/documents.js');const doc=await PDFDocument.create();doc.addPage();doc.catalog.set(PDFName.of('OpenAction'),doc.context.obj({S:'JavaScript',JS:'alert(1)'}));
 await assert.rejects(count(new Blob([await doc.save()])),/Active or embedded/);
});

test('public paper route escapes search and only renders verified published results',async()=>{
 const pg=new PGlite();const q=pg.query.bind(pg);const previous=process.env.KYNETRA_PYQ;
 try{await pg.exec(await readFile('db/pyq.sql','utf8'));process.env.KYNETRA_PYQ='1';
 const payload={exam:'UGC NET fixture',board:'Test authority',year:'2025',paper:'Paper 1',language:'English',subject:'Geography',source:'https://example.org/paper.pdf',verified:'2025-01-01',file:'PDF'};
 await papers({payload,state:'published',confirmed:true},q);await papers({payload:{...payload,subject:'Private Physics Fixture'},state:'draft'},q);
 const html=await explore('/explore/pyq/',()=>({query:q}),{q:'Geography'});assert.match(html,/UGC NET fixture/);assert.doesNotMatch(html,/Private Physics Fixture/);assert.match(html,/name="robots" content="noindex,follow"/);
 const empty=await explore('/explore/pyq/',()=>({query:q}),{q:'<script>alert(1)</script>'});assert.match(empty,/&lt;script&gt;/);assert.doesNotMatch(empty,/<script>alert/);
 }finally{if(previous===undefined)delete process.env.KYNETRA_PYQ;else process.env.KYNETRA_PYQ=previous;await pg.close();}
});
