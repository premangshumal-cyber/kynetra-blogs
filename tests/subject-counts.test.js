import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,changeTerm,subjectCounts,listNotices,getNotice} from '../lib/opportunities.js';

test('subject counts match distinct visible notices and multi-subject Others',async()=>{
 const server=await testServer();
 try{
  const {db,url}=server;const admin={id:null,role:'administrator'};
  await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Geography'}));
  const terms=await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Environmental Science'}));
  const geo=terms.find(t=>t.name==='Geography').id,env=terms.find(t=>t.name==='Environmental Science').id;
  const today=(await db.query("SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date::text AS day")).rows[0].day;
  const base={kind:'phd',state:'published',title:'Hydrology doctoral call',description:'Official research admission',source_url:'https://example.edu/call',region:'West Bengal',closes:today};
  const save=n=>db.transaction(q=>saveNotice(q,{...base,...n},admin));
  const a=await save({terms:[geo,env,geo],metadata:{other_subjects:'River Science'}});
  await save({title:'Second call',terms:[geo]});
  await save({title:'No subject yet'});
  await save({title:'Private call',state:'draft',terms:[geo,env]});
  await save({title:'Scheduled call',publish_at:'2099-01-01',terms:[geo]});
  await save({title:'Expired call',closes:'2001-01-01',terms:[env]});
  await save({title:'Research vacancy',kind:'project',terms:[env]});
  const counts=await subjectCounts(db.query,{kind:'phd',subject:String(env)});
  assert.equal(counts.total,3);assert.equal(counts.counts.Geography,2);assert.equal(counts.counts['Environmental Science'],1);assert.equal(counts.counts.Others,2);
  assert.equal((await listNotices(db.query,{kind:'phd',subject:'others'})).items.length,2);
  assert.equal((await subjectCounts(db.query,{kind:'project'})).counts['Environmental Science'],1);
  assert.equal((await subjectCounts(db.query,{kind:'phd',archive:'1'})).total,1);
  assert.equal((await subjectCounts(db.query,{kind:'phd',region:'Delhi'})).total,0);
  assert.equal((await getNotice(db.query,a.id)).metadata.other_subjects,'River Science');
  const html=await (await fetch(url+'/phd-admissions/geography/')).text();
  assert.match(html,/class="subject-count" aria-label="2 notifications">2/);
  assert.match(html,/Closing soon/);assert.match(html,/class="soon-card"/);
  assert.doesNotMatch(html,/Private call|Scheduled call|Expired call/);
  const other=await (await fetch(url+'/phd-admissions/others/')).text();
  assert.match(other,/No subject yet/);assert.match(other,/Hydrology doctoral call/);
 }finally{await server.close()}
});
