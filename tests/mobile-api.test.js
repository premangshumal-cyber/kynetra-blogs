import test from 'node:test';
import assert from 'node:assert/strict';
import {publicNoticeHandler} from '../api/public-notices.js';
import {testServer} from '../scripts/test-server.mjs';
import {saveNotice,changeTerm} from '../lib/opportunities.js';

test('mobile API reflects publishing, editing, archiving and deletion without Studio credentials',async()=>{
 const server=await testServer();
 try{
  const {db}=server,admin={id:null,role:'administrator'};
  const save=n=>db.transaction(q=>saveNotice(q,n,admin));
  const call=async(query={},method='GET')=>{
   const out={status:200,headers:{}};
   await publicNoticeHandler(db)({query,method},{setHeader:(k,v)=>out.headers[k]=v,status(s){out.status=s;return this},json(v){out.body=v;return this}});
   return out;
  };
  const terms=await db.transaction(q=>changeTerm(q,{kind:'subject',name:'Hydrology'}));
  const base={title:'Mobile test',kind:'phd',description:'Public description',source_url:'https://example.edu/notice.pdf',terms,extracted_text:'Private extraction'};
  const draft=await save({...base,state:'draft'});
  assert.equal((await call({id:draft.id})).status,404);
  assert.equal((await call()).body.items.length,0);
  const future=await save({...base,state:'published',publish_at:'2099-01-01T00:00:00Z'});
  assert.equal((await call({id:future.id})).status,404);
  const pub=await save({...base,...draft,state:'published'});
  const list=await call({subject:String(terms[0].id),q:'Mobile'});
  assert.deepEqual(list.body.items.map(n=>n.id),[pub.id]);
  assert.equal(list.headers['Cache-Control'],'no-store');
  const detail=(await call({id:pub.id})).body.item;
  assert.equal(detail.pdf_url,base.source_url);
  assert.equal(detail.official_url,null);
  assert.equal(detail.extracted_text,undefined);
  assert.equal(detail.owner_id,undefined);
  assert.equal((await call({view:'terms'})).body.terms[0].name,'Hydrology');
  const edited=await save({...base,...pub,title:'Updated mobile test',state:'published',closes:'2000-01-01'});
  assert.equal((await call()).body.items.length,0);
  assert.equal((await call({archive:'1'})).body.items[0].title,'Updated mobile test');
  await save({...base,...edited,state:'deleted'});
  assert.equal((await call({id:pub.id})).status,404);
  assert.equal((await call({},'POST')).status,405);
 }finally{await server.close()}
});
