import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {deliveryConfig,submitZoho,sendReply} from '../lib/zoho-delivery.js';
import {mailbox} from '../lib/mailbox.js';

const sender='fixture@kynetra.in',config={account:'1234567',sender,mode:'self-test'};
test('no direct transport by default, no live mode on previews',()=>{
 const env={KYNETRA_ZOHO_CLIENT_ID:'fixture',KYNETRA_ZOHO_CLIENT_SECRET:'fixture',KYNETRA_ZOHO_REFRESH_TOKEN:'fixture',KYNETRA_ZOHO_ACCOUNT_ID:config.account,KYNETRA_VERIFIED_SENDERS:sender,VERCEL_ENV:'preview'};
 assert.equal(deliveryConfig(env),null);
 assert.equal(deliveryConfig({...env,KYNETRA_ZOHO_MODE:'live'}),null);
 assert.equal(deliveryConfig({...env,KYNETRA_ZOHO_MODE:'self-test'}).mode,'self-test');
 assert.equal(deliveryConfig({...env,KYNETRA_ZOHO_MODE:'live',VERCEL_ENV:'production',KYNETRA_VERIFIED_SENDERS:'x@example.invalid'}),null);
});
test('transport distinguishes rejection, ambiguity and submission without retries',async()=>{
 for(const [code,expected] of [[403,'failed'],[429,'failed'],[500,'unknown'],[0,'unknown'],[202,'unknown'],[200,'submitted']]){
  let calls=0;
  const result=await submitZoho(config,{to:sender,html:'<b>hello</b>',subject:'Re: Test'},async (url,opt)=>{
   calls++;
   if(calls===1)return Response.json({access_token:'mock'});
   assert.equal(url,'https://mail.zoho.in/api/accounts/1234567/messages');
   assert.equal(opt.redirect,'error');
   assert.equal(JSON.parse(opt.body).toAddress,sender);
   if(!code)throw Error('timeout');
   return Response.json(code===200?{status:{code},data:{messageId:'123'}}:{},{status:code});
  });
  assert.equal(calls,2);
  assert.equal(result.state,expected);
 }
});
test('only a confirmed provider submission resolves the original enquiry and consumes one draft',async()=>{
 const s=await testServer();
 try{
  const user={id:null,role:'administrator'};
  const id=crypto.randomUUID(),key='draft/admin/'+id;
  const post=b=>mailbox({...b,id},s.db,user);
  const thread=()=>post({action:'mailThread'});
  await s.db.query('INSERT INTO enquiries(id,document,resolved) VALUES($1,$2::text::jsonb,false)',[id,JSON.stringify({email:sender,name:'Test',subject:'Question',message:'Test message'})]);
  const {ref}=await thread();
  const draft={from:sender,to:sender,subject:'Re: Question',body:'Test answer',signature:'Kynetra',greeting:'Dear Reader,',ref};
  const save=(revision,value)=>post({action:'mailDraft',value,revision});
  let calls=0;
  const send=(revision,version,state)=>sendReply(s.db,{id,version,revision,resolve:true},user,key,()=>ref,config,async()=>{calls++;return {state}});
  await save(0,{...draft,to:'other@example.invalid'});
  await assert.rejects(send(1,0,'submitted'));
  await save(1,{...draft,hasFile:true});
  await assert.rejects(send(2,0,'submitted'));
  assert.equal(calls,0);
  await save(2,draft);
  assert.equal((await send(3,0,'failed')).state,'failed');
  assert.equal((await thread()).resolved,false);
  assert.equal((await send(3,2,'unknown')).state,'unknown');
  await assert.rejects(send(3,4,'submitted'));
  const row=await thread();
  assert.equal(row.resolved,false);
  assert.equal(calls,2);
  await post({action:'mailChange',items:[{id,version:4}],kind:'reconcile',value:row.document.desk.pendingMail});
  assert.equal((await send(3,5,'submitted')).state,'submitted');
  await assert.rejects(send(3,5,'submitted'));
  assert.equal(calls,3);
  assert.equal((await thread()).resolved,true);
  assert.equal((await post({action:'mailDraft'})).payload,null);
 }finally{await s.close()}
});
