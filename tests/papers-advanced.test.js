import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {papers, paperData, publicPaperPage} from '../lib/papers.js';

const payload = {
  exam: 'Local fixture', board: 'Test authority', year: '2020', subject: 'Geography',
  language: 'English', paper: 'Paper 1 shift A', source: 'https://example.org/paper.pdf',
  verified: '2025-01-01', file: 'PDF',
};

test('paper metadata validation rejects false dates, untrusted URL syntax and non-string metadata', () => {
  for (const field of [
    {verified:'2025-02-30'}, {year:2020}, {source:'javascript:alert(1)'}, {source:'https://127.0.0.1/test'},
    {source:'https://example.local/path'}, {source:'https://a:b@example.org/'}, {subject:'a\u0000b'},
    {source:'https://example.org:444/file'},
  ]) assert.throws(() => paperData({...payload,...field}), e => e.httpStatus === 400);
  assert.equal(paperData({...payload,exam:'  Local   fixture  '}).exam,'Local fixture');
});

test('paper catalogue: isolated pagination, global filter, duplicate identity, stale edit and backup', async () => {
  const pg = new PGlite();
  const query = pg.query.bind(pg);
  try {
    await pg.exec(await readFile('db/pyq.sql','utf8'));
    delete process.env.KYNETRA_PYQ;
    await assert.rejects(papers({action:'papers'},query),e=>e.httpStatus===403);
    process.env.KYNETRA_PYQ = '1';
    const save = (p,state='published',extra={}) => papers({action:'savePaper',payload:p,state,confirmed:true,...extra},query);
    const {id} = await save(payload);
    await assert.rejects(save({...payload,exam:'local   fixture',source:'https://example.org/different.pdf'}),e=>e.httpStatus===409);
    await save({...payload,paper:'Paper 1 shift B'});
    await save({...payload,paper:'Paper 2',subject:'Hydrology'});
    await save({...payload,paper:'Paper 3',subject:'Meteorology'},'draft');
    await save({...payload,paper:'Paper 4',subject:'Geomorphology'},'archived');
    // Identical timestamp tests the ID tie-breaker and no skipped records.
    await query("UPDATE kynetra_papers SET changed='2025-01-01T00:00:00.123456Z'::timestamptz");
    const first = await publicPaperPage(query,{limit:1});
    const second = await publicPaperPage(query,{limit:1,cursor:first.nextCursor});
    const third = await publicPaperPage(query,{limit:1,cursor:second.nextCursor});
    assert.equal(third.nextCursor,null);
    assert.equal(new Set([first.rows[0].paper,second.rows[0].paper,third.rows[0].paper]).size,3);
    const filtered = await publicPaperPage(query,{query:'hydrology 2020',limit:1});
    assert.equal(filtered.rows[0].subject,'Hydrology');
    assert.equal(filtered.nextCursor,null);
    assert.deepEqual((await publicPaperPage(query,{query:"%' OR 1=1 --"})).rows,[]);
    assert.deepEqual((await publicPaperPage(query,{query:'meteorology'})).rows,[]);
    await assert.rejects(publicPaperPage(query,{cursor:'invalid'}),e=>e.httpStatus===400);
    await assert.rejects(publicPaperPage(query,{limit:101}),e=>e.httpStatus===400);
    const admin = await papers({action:'papers',query:'geomorphology',state:'archived'},query);
    assert.equal(admin.rows.length,1);
    await assert.rejects(save(payload,'draft',{id,revision:99}),e=>e.httpStatus===409);
    await save(payload,'draft',{id,revision:1});
    const restored = await papers({action:'papers',mode:'backup',limit:2},query);
    const later = await papers({action:'papers',mode:'backup',limit:2,cursor:restored.nextCursor},query);
    const last = await papers({action:'papers',mode:'backup',limit:2,cursor:later.nextCursor},query);
    const all = [...restored.rows,...later.rows,...last.rows];
    assert.equal(last.nextCursor,null);
    assert.equal(new Set(all.map(r=>r.id)).size,5);
    assert.equal(all.find(r=>r.id===id).revision,2);
    assert.equal(all.find(r=>r.id===id).state,'draft');
    // A fresh isolated restore from the metadata is possible as draft, but the
    // normal save endpoint deliberately refuses to overwrite duplicate identity.
    await assert.rejects(save(all[0].payload,'draft'),e=>e.httpStatus===409);
  } finally {
    delete process.env.KYNETRA_PYQ;
    await pg.close();
  }
});

// Run alongside the browser suite with CHROMIUM_PATH pointing to the tested
// Chromium executable. This drives the real Studio component without accounts,
// production data, or real writes; its request shape is checked through mocks.
test('Studio paper manager mobile-width workflow, revision and backup import', {
  skip: !process.env.CHROMIUM_PATH,
}, async () => {
  const {chromium} = await import('playwright-core');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const p = await browser.newPage({viewport:{width:390,height:844}});
    await p.setContent('<details id="papers" open></details>');
    const code = (await readFile('web/papers.js','utf8')).replace('export function setup','window.setup = function setup');
    await p.addScriptTag({content:code});
    await p.evaluate((sample) => {
      window.calls = [];
      const call = async (action,b) => {
        calls.push({action,b});
        if(action === 'savePaper') return {id:'a'};
        if(b.mode === 'backup') return {rows:[{id:'a',revision:1,state:'published',payload:sample}],nextCursor:null};
        if(b.cursor) return {rows:[{id:'b',revision:1,state:'draft',payload:{...sample,paper:'Paper B'}}],nextCursor:null};
        return {rows:[{id:'a',revision:1,state:'published',payload:sample}],nextCursor:'next'};
      };
      window.setup(document.querySelector('#papers'),call,fn=>fn);
    }, payload);
    await p.getByRole('button',{name:'Load papers'}).click();
    await p.getByText('Papers loaded.',{exact:true}).waitFor();
    assert.equal(await p.locator('[data-page-info]').textContent(),'Page 1 · 1 record(s) · More available');
    await p.getByRole('button',{name:'Next page'}).click();
    await p.getByText('Page 2 · 1 record(s)',{exact:true}).waitFor();
    await p.getByRole('button',{name:'Previous page'}).click();
    await p.getByText('Page 1 · 1 record(s) · More available',{exact:true}).waitFor();
    const form = p.locator('[data-editor]');
    await p.locator('[data-pick]').selectOption('a');
    assert.equal(await form.locator('[name=exam]').inputValue(),payload.exam);
    await form.locator('[name=state]').selectOption('draft');
    await form.getByRole('button',{name:'Save paper'}).click();
    await p.getByText('Paper saved.',{exact:true}).waitFor();
    const save = await p.evaluate(()=>calls.find(c=>c.action==='savePaper'));
    assert.equal(save.b.id,'a');
    assert.equal(save.b.revision,1);
    assert.equal(save.b.state,'draft');
    assert.equal(save.b.payload.exam,payload.exam);
    await p.getByText('Paper catalogue backup',{exact:true}).click();
    const download = p.waitForEvent('download');
    await p.getByRole('button',{name:'Download backup JSON'}).click();
    const file = await download;
    assert.match(file.suggestedFilename(),/kynetra-papers/);
    const json = JSON.parse(await readFile(await file.path(),'utf8'));
    assert.equal(json.records.length,1);
    await p.locator('[data-import]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
    await p.getByText('Backup opened locally. Select an entry to review.',{exact:true}).waitFor();
    await p.locator('[data-backup-pick]').selectOption('0');
    await p.getByRole('button',{name:'Review selected entry as new draft'}).click();
    assert.equal(await form.locator('[name=state]').inputValue(),'draft');
    assert.equal(await form.locator('[name=exam]').inputValue(),payload.exam);
    assert.equal(await p.locator('[data-pick]').inputValue(),'');
    assert.equal(await p.evaluate(()=>calls.filter(c=>c.action==='savePaper').length),1);
  } finally {await browser.close();}
});
