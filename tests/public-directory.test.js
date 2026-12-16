import test from 'node:test';
import assert from 'node:assert/strict';
import {readerHandler} from '../api/reader.js';
import {publicDirectory} from '../lib/public-directory.js';
import {testServer} from '../scripts/test-server.mjs';
import {changeTerm,listNotices,relatedNotices,saveNotice} from '../lib/opportunities.js';
import {portal} from '../lib/portal.js';

test('static, retired, private and malformed routes never activate the publishing connection',async()=>{
 let opens=0;
 const handle=readerHandler({resolve:async()=>{opens++;throw Error('offline')}});
 async function request(route,status,q,method='GET'){
  let code,body;
  const res={setHeader(){},status(n){code=n;return this},send(html){body=html},end(){}};
  await handle({query:{route,q},method,headers:{}},res);
  assert.equal(code,status,route);return body;
 }
 assert.match(await request('categories',200),/Browse notifications/);
 assert.equal(await request('categories',200,undefined,'HEAD'),'');
 for(const route of ['articles/unknown','draft/x','preview/a','notice/wrong','notification/invalid'])await request(route,404);
 await request('articles',410);
 await request('search',400,'a'.repeat(251));
 await request('search',400,['two','inputs']);
 await request('notifications',405,undefined,'POST');
 assert.equal(opens,0);
 for(const route of ['','notifications','search','about','sitemap.xml','feed.xml','article/a','institutions/school'])await request(route,503);
 assert.equal(opens,8);
});

test('only identical public directories reuse names, including across editable and scheduled content',async()=>{
 const server=await testServer(),{db}=server;
 try{
  const cache=new Map(),admin={role:'administrator',id:null};
  const records=[];
  const q=async(...args)=>{const r=await db.query(...args);records.push(r.rows[0]);return r};
  const read=()=>publicDirectory(q,false,true,cache);
  const term=(name,id)=>db.transaction(t=>changeTerm(t,{id,kind:'subject',name}));
  const [t]=await term('Preview test hydrology');
  const save=n=>db.transaction(q=>saveNotice(q,{title:'Catchment modelling',kind:'phd',state:'published',
   description:'Example from test corpus',source_url:'https://example.org',terms:[t.id],...n},admin));
  const future=await save({publish_at:'2099-01-01T00:00:00Z'});
  assert.deepEqual((await read()).terms,[]);
  await read();assert.equal(records.at(-1).entries,null);
  const pub=await save({});
  assert.equal((await read()).terms[0].name,t.name);
  await read();assert.equal(records.at(-1).entries,null);
  await term('Updated catchment subject',t.id);
  assert.equal((await read()).terms[0].name,'Updated catchment subject');
  await db.query("UPDATE opportunities SET state='draft',revision=revision+1 WHERE id=$1",[pub.id]);
  assert.deepEqual((await read()).terms,[]);
  await db.query("UPDATE opportunities SET publish_at=now()+interval '15 seconds' WHERE id=$1",[future.id]);
  const scheduled=await read();
  assert.ok(Number(scheduled.common.ttl)<=15);assert.deepEqual(scheduled.terms,[]);
  await db.query("UPDATE opportunities SET publish_at=now()-interval '1 second' WHERE id=$1",[future.id]);
  assert.equal((await read()).terms.length,1);
  await db.query("UPDATE opportunities SET state='deleted' WHERE id=$1",[future.id]);
  assert.deepEqual((await read()).terms,[]);
  await assert.rejects(publicDirectory(async()=>{throw Error('offline')},false,false,cache),/offline/);
 }finally{await server.close()}
});

test('concurrent public reads retain their own verified directory and reject mismatches',async()=>{
 const cache=new Map(),old={signature:'a',terms:[{name:'Old'}]};
 cache.set('subject',old);
 const response=async()=>{
  cache.set('subject',{signature:'b',terms:[{name:'New'}]});
  return {rows:[{signature:'a',entries:null}]};
 };
 assert.equal((await publicDirectory(response,false,true,cache)).terms[0].name,'Old');
 await assert.rejects(publicDirectory(response,false,true,cache),/mismatch/);
});

test('related cards retain order, region and visibility with a bounded projection',async()=>{
 const server=await testServer(),{db}=server;
 try{
  const save=n=>db.transaction(q=>saveNotice(q,{title:'State opportunity',kind:'state',region:'Kerala',
   description:'State listing',source_url:'https://example.org',state:'published',...n},{role:'administrator',id:null}));
  const a=await save({});
  for(let i=1;i<=6;i++)await save({closes:'2099-01-0'+i,title:'Call '+i});
  await save({state:'draft'});await save({region:'Gujarat',closes:'2098-01-01'});
  await save({publish_at:'2099-01-01'});await save({closes:'2000-01-01'});
  const filters={kind:'state',region:'Kerala'};
  const expected=(await listNotices(db.query,filters)).items.filter(n=>n.id!==a.id).slice(0,3);
  const actual=await relatedNotices(db.query,{...a,...filters});
  assert.deepEqual(actual.map(n=>n.id),expected.map(n=>n.id));
  assert.equal(actual.length,3);
  assert.deepEqual(Object.keys(actual[0]).sort(),['id','terms','title']);
  let calls=0;
  const sample={query:(...args)=>{calls++;return db.query(...args)}};
  await portal(sample,'/notification/'+a.id);assert.equal(calls,3);
  calls=0;
  const result=await portal(sample,'/search',{kind:'state',region:'Gujarat',q:'State opportunity'});
  assert.match(result.body,/class="count">1 notice</);
  assert.doesNotMatch(result.body,/class="soon-card"/);
 }finally{await server.close()}
});
