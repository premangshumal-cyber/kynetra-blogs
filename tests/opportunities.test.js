import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,getNotice,listNotices,changeTerm} from '../lib/opportunities.js';
import {seoTitle} from '../lib/academic.js';
import {makeSnapshot,applySnapshot} from '../lib/web-recovery.js';
import {readable} from '../api/media.js';
const admin={id:null,role:'administrator'},author={id:'local-author',role:'author'};
const base={title:'Doctoral hydrology admission',kind:'phd',description:'A doctoral studentship.',source_url:'https://example.edu/admissions',state:'published'};
test('public portal, notification lifecycle, roles, atomic bulk operations and database recovery',async()=>{
 const server=await testServer();
 try{
  const {db,url,secret}=server;
  const post=async(b,token=secret)=>fetch(url+'/api/opportunities',{method:'POST',headers:{'Content-Type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});
  const save=(n,user=admin)=>db.transaction(q=>saveNotice(q,n,user));
  const terms=await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Water resources'}));
  const pdf='a'.repeat(64)+'.pdf';
  await db.query('INSERT INTO verified_documents VALUES($1)',[pdf]);
  const draft=await save({...base,state:'draft',pdf,terms});
  assert.equal(await readable(pdf,db),false);
  assert.equal((await fetch(url+'/notification/'+draft.id)).status,404);
  assert.doesNotMatch(await (await fetch(url+'/notifications')).text(),/Water resources/);
  const future=await save({...base,publish_at:'2099-01-01T00:00:00Z'});
  assert.equal((await fetch(url+'/notification/'+future.id)).status,404);
  const pub=await save({...base,...draft,pdf,terms,extracted_text:'Palaeochannel monitoring'});
  assert.equal(await readable(pdf,db),true);
  assert.match(await (await fetch(url+'/notifications')).text(),/Water resources/);
  assert.equal((await getNotice(db.query,pub.id)).status,'open');
  const today=(await db.query("SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date::text AS day")).rows[0].day;
  await save({...base,closes:today,title:'Inclusive deadline'});
  const archived=await save({...base,closes:'2000-05-30'});
  const upcoming=await save({...base,opens:'2099-05-30'});
  const filtered=await listNotices(db.query,{subject:String(terms[0].id),q:'Palaeochannel'});
  assert.deepEqual(filtered.items.map(r=>r.id),[pub.id]);
  assert.equal((await getNotice(db.query,upcoming.id)).status,'upcoming');
  assert.equal((await listNotices(db.query,{archive:'1'})).items[0].id,archived.id);
  assert.equal((await listNotices(db.query)).items.length,3);
  assert.equal((await post({action:'terms'},null)).status,401);
  const bulk=await post({action:'bulk',items:[{...base,title:'Should roll back'},{...base,kind:'bad'}]});assert.equal(bulk.status,400);
  assert.equal((await listNotices(db.query,{q:'roll back'})).items.length,0);
  const stale=await post({action:'save',notice:{...base,...draft}});assert.equal(stale.status,409);
  await assert.rejects(save({...base,...pub},author),{httpStatus:403});
  await assert.rejects(save({...base,kind:'state',region:''}),{httpStatus:400});
  const home=await fetch(url);assert.equal(home.status,200,await home.clone().text());
  assert.ok((await home.text()).includes(seoTitle.replaceAll('&','&amp;')));assert.match(home.headers.get('vercel-cdn-cache-control'),/s-maxage/);
  const detail=await fetch(url+'/notification/'+pub.id);assert.equal(detail.status,200);assert.match(await detail.text(),/Read the notification PDF/);
  const sitemap=await (await fetch(url+'/sitemap.xml')).text();assert.ok(sitemap.includes(pub.id));assert.ok(!sitemap.includes(future.id));
  const first=await save({...base,title:'One multiple edit'});
  const second=await save({...base,title:'Two multiple edit'});
  const action={action:'editSelected',selection:[first,second],changes:{closes:'2001-02-03'}};
  assert.equal((await post({...action,selection:[first,{...second,revision:3}]})).status,409);
  assert.equal((await getNotice(db.query,first.id)).closes,null);
  assert.equal((await post(action)).status,200);
  for(const item of [first,second])assert.equal((await getNotice(db.query,item.id)).status,'archived');
  const data=await db.transaction(async q=>{await q('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');return makeSnapshot(q)});
  await save({...base,id:pub.id,revision:2,state:'deleted'});
  assert.equal(await readable(pdf,db),false);
  await db.transaction(q=>applySnapshot(q,data));
  assert.equal(await readable(pdf,db),true);
  assert.ok((await getNotice(db.query,pub.id)).revision>pub.revision);
  const stats=await post({action:'monitor'});assert.equal(Number((await stats.json()).scheduled),1);
 }finally{await server.close()}
});


test('unchanged legacy external PDF reference survives an ordinary edit without becoming a verified object',async()=>{
 const {db,close}=await testServer();
 try{
  const original=await db.transaction(q=>saveNotice(q,{...base,source_url:'https://example.edu/official-other.pdf',state:'published'},admin));
  const legacy='https://example.edu/merit-list/'+('x'.repeat(90))+'.pdf';
  await db.query('UPDATE opportunities SET pdf=$1 WHERE id=$2',[legacy,original.id]);
  const edit={...base,id:original.id,revision:original.revision,source_url:'https://example.edu/official-other.pdf',pdf:legacy,title:'Revised title only',state:'published'};
  await db.transaction(q=>saveNotice(q,edit,admin));
  const saved=await getNotice(db.query,original.id,admin);
  assert.equal(saved.pdf,legacy);assert.equal(saved.source_url,edit.source_url);assert.equal(saved.title,edit.title);
  assert.equal((await db.query('SELECT id FROM verified_documents WHERE id=$1',[legacy])).rows.length,0);
  await assert.rejects(db.transaction(q=>saveNotice(q,{...edit,revision:saved.revision,source_url:''},admin)),{httpStatus:400});
  await assert.rejects(db.transaction(q=>saveNotice(q,{...edit,revision:saved.revision,pdf:legacy+'?changed=1'},admin)),{httpStatus:400});
  await assert.rejects(db.transaction(q=>saveNotice(q,{...base,pdf:legacy},admin)),{httpStatus:400});
 }finally{await close()}
});


test('Studio overview separates expired eligibility from current work and scheduled publication',async()=>{
 const {db,close,secret,url}=await testServer();
 try{
  const save=n=>db.transaction(q=>saveNotice(q,{...base,...n},admin));
  const current=await save({title:'Current review',closes:'2098-12-31'});
  const exp=await save({title:'Expired review',closes:'2000-01-01'});
  const scheduled=await save({title:'Scheduled review',publish_at:'2099-01-01T00:00:00Z'});
  const response=await fetch(url+'/api/opportunities',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},body:JSON.stringify({action:'overview'})});
  assert.equal(response.status,200);const result=await response.json();
  assert.equal(result.counts.eligibility_pending,1);assert.equal(result.counts.eligibility_historical,1);assert.equal(result.counts.scheduled,1);assert.equal(result.counts.ranking_pending,2);
  assert.ok(result.attention.some(x=>x.id===current.id));assert.ok(!result.attention.some(x=>x.id===exp.id||x.id===scheduled.id));
 }finally{await close()}
});
