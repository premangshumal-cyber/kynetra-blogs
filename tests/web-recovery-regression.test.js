import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makeSnapshot,applySnapshot} from '../lib/web-recovery.js';
import {similarity} from '../lib/discovery/search.js';
import {documentReview} from '../lib/discovery/pdf-review.js';
import {indexedPageEvidence} from '../lib/discovery/pdf-index.js';
import {parseIntent} from '../lib/discovery/intent.js';
test('isolated restore invalidates old score/page bindings and sessions, preserves private inbox',async()=>{
 // All rows are synthetic and this PGlite instance has no network connection.
 const pg=new PGlite(),q=pg.query.bind(pg);
 try{
  await pg.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
  const id='8d72ef56-dd5c-4d8d-b422-68bbc917cb81',revision=1,source='https://iiitkalyani.ac.in/api/serve/2026/12/10/PhD_Admission_Spring_Semester_2026_27_Advertisement_Website_1796884107_fb8c5f31.pdf';
  await q("INSERT INTO studio_users(id,username,role,salt,password_hash) VALUES('fixture-user','fixture-editor','editor','synthetic','synthetic')");
  await q("INSERT INTO studio_sessions(digest,user_id,expires_at) VALUES('fixture-session','fixture-user','2099-01-01')");
  await q("INSERT INTO opportunities(id,revision,title,kind,description,source_url,publish_at,state) VALUES($1,$2,'Original synthetic notice','phd','original description',$3,'2000-01-01','published')",[id,revision,source]);
  const term=(await q("INSERT INTO opportunity_terms(kind,name) VALUES('subject','Fixture geography') RETURNING id")).rows[0].id;
  await q("INSERT INTO opportunity_links(notice_id,term_id) VALUES($1,$2)",[id,term]);
  const enquiry='11111111-2222-4333-8444-555555555555';
  await q("INSERT INTO enquiries(id,document) VALUES($1,'{\"fixture\":true}'::jsonb)",[enquiry]);
  const before=(await q("SELECT id,revision,source_url,pdf FROM opportunities WHERE id=$1",[id])).rows[0];
  assert.equal(documentReview(before).state,'indexed');
  assert.ok(indexedPageEvidence(before,parseIntent('computer science')));
  assert.ok(Number.isFinite(similarity(id,revision,'computer science')));
  const snapshot=await makeSnapshot(q);
  await q("UPDATE opportunities SET title='Changed synthetic notice',revision=revision+5 WHERE id=$1",[id]);await q("UPDATE enquiries SET resolved=true WHERE id=$1",[enquiry]);
  await pg.transaction(tx=>applySnapshot(tx.query.bind(tx),snapshot));
  const notice=(await q("SELECT id,source_url,pdf,title,revision FROM opportunities WHERE id=$1",[id])).rows[0];
  assert.equal(notice.title,'Original synthetic notice');assert.ok(notice.revision>revision+5);
  assert.equal(similarity(id,notice.revision,'computer science'),null);
  assert.equal(indexedPageEvidence(notice,parseIntent('computer science')),null);
  assert.equal(documentReview(notice).state,'superseded');
  assert.equal((await q("SELECT count(*)::int AS n FROM studio_sessions")).rows[0].n,0);
  assert.equal((await q("SELECT resolved FROM enquiries WHERE id=$1",[enquiry])).rows[0].resolved,true);
  assert.equal((await q("SELECT count(*)::int AS n FROM opportunity_links WHERE notice_id=$1",[id])).rows[0].n,1);
 }finally{await pg.close()}
});
