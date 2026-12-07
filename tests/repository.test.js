import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {mutate,migrateIntoEmpty,snapshot,publicWhere} from '../lib/repository.js';
import {makeBackup,verifyBackup} from '../lib/backup.js';
test('transactional migration, conflict handling, revision, redirect, trash and recovery',async()=>{
 const pg=new PGlite();
 await pg.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
 const db={transaction:fn=>pg.transaction(tx=>fn(tx.query.bind(tx)))};
 const a={id:'abc',title:'hello',slug:'hello',status:'published',html:'<table><tr><td>বাংলা</td></tr></table>',updatedAt:'2026-12-01T10:00:00Z'};
 const source={version:4,articles:[a],ads:[{id:'ad1',enabled:false}]};
 try {
  assert.deepEqual(await migrateIntoEmpty(db,verifyBackup(makeBackup(source))),source);
  await assert.rejects(migrateIntoEmpty(db,source),/empty/);
  await mutate(db,4,'saveArticle',a.id,()=>({...a,slug:'updated'}));
  await assert.rejects(mutate(db,4,'deleteArticle',a.id),/changed/);
  assert.equal((await pg.query('SELECT slug FROM article_redirects')).rows[0].slug,'hello');
  assert.deepEqual((await pg.query('SELECT document FROM article_revisions')).rows[0].document,a);
  await mutate(db,5,'deleteArticle',a.id);
  assert.equal((await pg.query('SELECT * FROM articles WHERE '+publicWhere)).rows.length,0);
  await mutate(db,6,'restoreRevision',a.id,()=>a);
  assert.deepEqual((await snapshot(pg.query.bind(pg))).articles,[a]);
 } finally {await pg.close()}
});
