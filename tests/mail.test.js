import test from 'node:test';
import assert from 'node:assert/strict';
import {testServer} from '../scripts/test-server.mjs';
import {eml,validateFile} from '../web/mail-draft.js';
import {requiresReview,library,address,fill,formatMail} from '../lib/mail-format.js';

test('mail rendering escapes untrusted fields and local MIME drafts reject unsafe headers',async()=>{
 assert.equal(library.length,25);
 assert.equal(new Set(library.map(t=>t.id)).size,25);
 assert.deepEqual(library.filter(requiresReview).map(t=>t.id),['t2','t19','t20','t21']);
 assert.ok(requiresReview({id:'t20',confirm:false}));
 assert.ok(requiresReview({id:'copy',confirm:true}));
 assert.equal(fill('{{Recipient Name}} · {{Missing}}',{'Recipient Name':'Asha'}),'Asha · {{Missing}}');
 assert.equal(address('a@b.invalid\r\nBcc: a@b.invalid'),false);
 const d={to:'a@example.invalid',subject:'Enquiry · আবেদন',greeting:'Dear <script>',ref:'KYN-1',body:'<img onerror=alert(1)> **Hello** [link](javascript:alert(1))',signature:'Support',disclaimer:true};
 const mail=formatMail(d);
 assert.doesNotMatch(mail.html,/<script|<img onerror|href="javascript:/);
 assert.match(mail.html,/<strong>Hello<\/strong>/);
 assert.match(mail.text,/Important information/);
 const out=await eml({d,...mail},new File(['%PDF-test'],'file.pdf',{type:'application/pdf'}));
 for(const fragment of ['multipart/mixed','multipart/alternative','text/plain','text/html','application/pdf','X-Unsent: 1'])assert.ok(out.includes(fragment));
 await assert.rejects(eml({d:{...d,subject:'X\r\nBcc: x@a.invalid'},...mail}));
 await assert.rejects(eml({d:{...d,bcc:'x@a.invalid'},...mail}));
 await assert.rejects(validateFile(new File(['invalid'],'bad.pdf',{type:'application/pdf'})));
});

test('admin-only mailbox, draft conflicts, transactional bulk edits and reversible trash',async()=>{
 const s=await testServer();
 const post=(action,body={},admin=true)=>fetch(s.url+'/api/management',{method:'POST',headers:{origin:s.url,'content-type':'application/json',...(admin?{authorization:'Bearer '+s.secret}:{})},body:JSON.stringify({...body,action})});
 try{
  for(const action of ['mailList','mailThread','mailDraft','mailSettings','mailChange']){
   const r=await post(action,{},false);assert.equal(r.status,403);assert.equal(r.headers.get('cache-control'),'no-store');
  }
  for(const name of ['Asha','Robin']){
   const r=await post('enquiry',{topic:'General enquiry',name,email:'sender@example.invalid',subject:'Closing date',message:'Please check this message',consent:'on'},false);
   assert.ok(r.ok);
  }
  const list=async()=> (await post('mailList',{stats:true,status:'All'})).json();
  const {rows,stats}=await list();assert.equal(stats[0].unread,2);
  const {id}=rows[0],items=rows.map(r=>({id:r.id,version:r.version}));
  const thread=async()=> (await post('mailThread',{id})).json();
  const first=await thread();
  const draft={id,value:{subject:'Test',body:'Draft'},revision:0};
  assert.equal((await post('mailDraft',draft)).status,200);
  assert.equal((await post('mailDraft',draft)).status,409);
  assert.equal((await (await post('mailDraft',{id})).json()).payload.body,'Draft');
  assert.equal((await post('mailChange',{items,kind:'status',value:'Trash'})).status,200);
  assert.equal((await list()).rows.every(r=>r.status==='Trash'),true);
  items[0].version=1;
  assert.equal((await post('mailChange',{items,kind:'status',value:'Resolved'})).status,409);
  assert.equal((await list()).rows.every(r=>r.status==='Trash'),true);
  items[1].version=1;
  assert.ok((await post('mailChange',{items,kind:'status',value:'Open'})).ok);
  assert.equal((await thread()).ref,first.ref);
  assert.equal((await thread()).document.message,first.document.message);
  assert.equal((await post('removeEnquiry',{id})).status,409);
  assert.equal((await list()).rows.length,2);
 }finally{await s.close()}
});
