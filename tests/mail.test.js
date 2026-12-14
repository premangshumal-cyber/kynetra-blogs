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
  for(const action of ['mailList','mailThread','mailDraft','mailSettings','mailChange','mailSend']){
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

test('manual confirmation consumes only the matching private draft once',async()=>{
 const s=await testServer();
 const post=(action,data={})=>fetch(s.url+'/api/management',{method:'POST',headers:{origin:s.url,'content-type':'application/json',authorization:'Bearer '+s.secret},body:JSON.stringify({...data,action})});
 try{
  const to='reader@example.invalid',subject='Enquiry';
  assert.ok((await post('enquiry',{topic:'General enquiry',name:'Reader',email:to,subject,message:'Please check this message',consent:'on'})).ok);
  const {rows:[{id}]}=await (await post('mailList',{status:'All'})).json();
  const save=async revision=>(await post('mailDraft',{id,revision,value:{to,subject,body:'Answer'}})).json();
  const record=(version,draftRevision,recipient=to)=>post('mailChange',{kind:'manual',items:[{id,version}],value:{to:recipient,subject,text:'Answer',resolve:true,draftRevision}});
  const first=await save(0),second=await save(first.revision);
  assert.ok(second.changed_at);
  assert.equal((await record(0,first.revision)).status,409);
  assert.equal((await record(0,second.revision,'other@example.invalid')).status,400);
  assert.equal((await (await post('mailThread',{id})).json()).resolved,false);
  assert.equal((await record(0,second.revision)).status,200);
  assert.equal((await record(1,second.revision)).status,409);
  const row=await (await post('mailThread',{id})).json();
  assert.equal(row.resolved,true);
  assert.deepEqual(row.document.desk.history.map(x=>x.type),['manual']);
  assert.equal((await (await post('mailDraft',{id})).json()).payload,null);
 }finally{await s.close()}
});

test('manual drafts omit unset sender, preserve UTF-8 and use only the selected reply address',async()=>{
 const d={to:'reader@example.invalid',subject:'Re: আবেদন',ref:'KYN-125',greeting:'Dear Reader,',body:'উত্তর'};
 const mail=formatMail(d);
 assert.ok(mail.text.includes(d.body));
 assert.ok(mail.html.includes(d.ref));
 assert.doesNotMatch(await eml({d,...mail}),/^(From|Reply-To):/m);
 d.from='test@example.invalid';
 assert.match(await eml({d,...formatMail(d)}),/^Reply-To: test@example.invalid\r?$/m);
 assert.equal(fill('{{constructor}}',{}),'{{constructor}}');
});
