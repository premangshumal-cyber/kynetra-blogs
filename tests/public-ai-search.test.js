import test from 'node:test';
import assert from 'node:assert/strict';
import {similarity,discover,ranking} from '../lib/discovery/search.js';
import {notices,scores} from '../lib/discovery/scores.js';
import {noticeFilters} from '../lib/opportunities.js';
test('topic scores are complete and bound to published revisions',()=>{
 assert.equal(new Set(notices.map(([id])=>id)).size,notices.length);
 for(const values of scores.values()){
  assert.equal(values.length,notices.length);
  assert.ok(values.every(x=>Number.isInteger(x)&&Math.abs(x)<=1000000));
 }
 const [id,revision]=notices[0];
 assert.ok(Number.isFinite(similarity(id,revision,'geography')));
 assert.equal(similarity(id,revision+1,'geography'),null);
 assert.equal(similarity('absent',revision,'geography'),null);
});
test('server ranks only candidates returned by the live catalogue',async()=>{
 const [id,revision]=notices[0];
 for(const q of ['PhD in Geography without JRF','ভূগোল পিএইচডি','भूगोल पीएचडी']){
  const f={q};
  const r=await discover(async()=>({rows:[{id,revision,title:'PhD Geography',subjects:['geography'],kind:'phd',core:'Geography',context:'Geography PhD'}]}),f,noticeFilters);
  assert.equal(r?.semantic,true);
  assert.deepEqual(f[ranking].map(x=>x.id),[id]);
 }
});

test('grouped discovery projection preserves candidate visibility, empty terms and ranking',async()=>{
 const {testServer}=await import('../scripts/test-server.mjs');
 const {parseIntent,assess,fuse}=await import('../lib/discovery/intent.js');
 const server=await testServer();
 try{
  const {db}=server;
  const known=(n)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const fixtures=[
   [1,'PhD in Geography','phd','Delhi','published','2099-01-01'],
   [2,'Geography research project','project','West Bengal','published','2099-01-01'],
   [3,'Manual geoscience PhD','phd','West Bengal','published','2099-01-01'],
   [4,'PhD Geography expired','phd','Delhi','published','2000-01-01'],
   [5,'Hidden Geography PhD','phd','Delhi','draft','2099-01-01'],
   [6,'Withdrawn Geography PhD','phd','Delhi','deleted','2099-01-01'],
   [7,'Future Geography PhD','phd','Delhi','published','2099-01-01'],
  ];
  for(const [n,title,kind,region,state,closes] of fixtures)await db.query('INSERT INTO opportunities(id,title,kind,region,state,closes,publish_at,description,source_url,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)',[known(n),title,kind,region,state,closes,n===7?'2098-01-01':'2000-01-01','Geography fellowship.','https://example.edu/official.pdf',JSON.stringify({reference:'TEST',eligibility:{summary:'Verification pending'}})]);
  const term=async(kind,name)=>(await db.query('INSERT INTO opportunity_terms(kind,name) VALUES($1,$2) RETURNING id',[kind,name])).rows[0].id;
  const geography=await term('subject','Geography'),institution=await term('institution','Example University');
  for(const n of [1,2,4,5,6,7])await db.query('INSERT INTO opportunity_links(notice_id,term_id) VALUES ($1,$2),($1,$3)',[known(n),geography,institution]);
  const cases=[
   [{q:'PhD in Geography'},[1,3]],
   [{q:'Geography research projects'},[2]],
   [{q:'PhD in Geography',region:'Delhi'},[1]],
   [{q:'PhD in Geography',archive:'1'},[4]],
   [{q:'PhD in Geography',kind:'project'},[]],
   [{q:'PhD in Geography',subject:String(geography)},[1,3]],
  ];
  for(const [f,expected] of cases){
   const intent=parseIntent(f.q);let observed;
   await discover(async(sql,params)=>{observed=(await db.query(sql,params)).rows;return {rows:observed}},f,noticeFilters);
   assert.deepEqual(observed.map(r=>r.id),expected.map(known),f.q);
   const baseline=(await db.query(`SELECT o.id,o.title,lower(o.title)=lower($1::text) AS exact_title,o.revision,o.kind,o.region,o.closes::text,o.source_url,o.pdf,
    ARRAY(SELECT lower(t.name) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE t.kind='subject' AND l.notice_id=o.id) AS subjects,
    concat_ws(' ',o.title,(SELECT string_agg(t.name,' ' ORDER BY t.id) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE l.notice_id=o.id),o.metadata->>'research_specialisations',o.metadata->>'exam_name',o.metadata->>'reference') AS core,
    concat_ws(E'\\n',o.description,left(o.extracted_text,4000),o.metadata->'eligibility'->>'summary') AS context,
    ${intent.profile?"o.metadata->'eligibility'":"NULL"} AS eligibility FROM opportunities o WHERE o.id=ANY($2::uuid[]) ORDER BY o.id`,[f.q,expected.map(known)])).rows;
   for(const row of baseline)row.similarity=similarity(row.id,row.revision,intent.mapped);
   assert.deepEqual(observed,baseline);
   assert.deepEqual(f[ranking]||[],fuse(baseline.map(row=>assess(row,intent)).filter(Boolean)));
  }
 }finally{await server.close()}
});
