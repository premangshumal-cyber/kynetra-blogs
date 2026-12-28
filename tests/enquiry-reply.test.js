import test from 'node:test';
import assert from 'node:assert/strict';
import {enquiryReply,sender,replyMarker} from '../lib/enquiry-reply.js';
import {draftConfig,saveZohoDraft,makeEnquiryDraft} from '../lib/zoho-draft.js';
const id='a0000000-0000-4000-8000-000000000001';
const doc={email:'reader@example.invalid',name:'Reader <img src=x>',subject:'Question\r\nBcc: untrusted@example.invalid',message:'PRIVATE enquiry must not appear in the reply'};
const env={KYNETRA_ZOHO_DRAFTS:'1',KYNETRA_ZOHO_CLIENT_ID:'test-client',KYNETRA_ZOHO_CLIENT_SECRET:'test-secret',KYNETRA_ZOHO_REFRESH_TOKEN:'test-refresh',KYNETRA_ZOHO_ACCOUNT_ID:'123'};
test('reply prepopulates original brand, recipient, subject, greeting, response field and footer',()=>{
 const m=enquiryReply(id,doc),u=new URL(m.mailto);
 assert.equal(u.pathname,'reader@example.invalid');
 assert.equal(u.searchParams.get('subject'),m.subject);
 assert.equal(u.searchParams.get('body'),m.text.replace(/\n/g,'\r\n'));
 assert.ok(!/[\r\n]/.test(m.subject));assert.equal(u.searchParams.has('bcc'),false);
 for(const value of ['Kynetra Academic & Careers',id,replyMarker,'Kynetra Support Team',sender,'Important information'])assert.ok(m.text.includes(value),value);
 assert.match(m.html,/apple-touch-icon\.png/);assert.match(m.html,/Reader &lt;img src=x&gt;/);
 assert.ok(!m.html.includes('<img src=x>'));assert.ok(!m.html.includes(doc.message));
 assert.throws(()=>enquiryReply(id,{...doc,email:'x@example.invalid,other@example.invalid'}));
});
test('draft config is explicit and rejects account URL injection',()=>{
 assert.equal(draftConfig({}),null);assert.equal(draftConfig({...env,KYNETRA_ZOHO_DRAFTS:'0'}),null);
 assert.equal(draftConfig({...env,KYNETRA_ZOHO_ACCOUNT_ID:'../../send'}),null);assert.equal(draftConfig(env).account,'123');
});
test('provider uses only unsent HTML draft mode',async()=>{
 const requests=[];const fake=async(url,options)=>{requests.push([url,options]);return new Response(JSON.stringify(requests.length===1?{access_token:'test-token'}:{status:{code:200},data:{messageId:'100'}}))};
 const r=await saveZohoDraft(draftConfig(env),enquiryReply(id,doc),fake);
 assert.equal(r.created,true);assert.equal(requests.length,2);
 assert.equal(requests[0][0],'https://accounts.zoho.in/oauth/v2/token');assert.equal(requests[1][0],'https://mail.zoho.in/api/accounts/123/messages');
 const payload=JSON.parse(requests[1][1].body);
 assert.equal(payload.mode,'draft');assert.equal(payload.mailFormat,'html');assert.equal(payload.fromAddress,sender);assert.equal(payload.toAddress,doc.email);
 assert.match(payload.content,/Kynetra Support Team/);assert.match(payload.content,/\[Write your response here\]/);
 assert.equal('scheduleTime' in payload,false);assert.equal('ccAddress' in payload,false);
});
test('failed or ambiguous result is not retried or reported as success',async()=>{
 let calls=0;const fake=async()=>{calls++;return calls===1?new Response(JSON.stringify({access_token:'fixture'})):new Response(JSON.stringify({status:{code:400}}),{status:400})};
 await assert.rejects(saveZohoDraft(draftConfig(env),enquiryReply(id,doc),fake),/could not confirm/);assert.equal(calls,2);
});
test('server resolves original recipient, rejects unavailable/missing enquiries, and limits calls',async()=>{
 const observed=[];const q=async(sql,params)=>{observed.push([sql,params]);return {rows:sql.startsWith('SELECT')?[{document:doc}]:[{count:1}]}};
 const delivery=async(conf,mail)=>({created:true,to:mail.to});
 assert.deepEqual(await makeEnquiryDraft({id,to:'different@example.invalid'},q,draftConfig(env),delivery),{created:true,to:doc.email});assert.deepEqual(observed[0][1],[id]);
 await assert.rejects(makeEnquiryDraft({id},q,null,delivery),/not connected/);
 await assert.rejects(makeEnquiryDraft({id},async()=>({rows:[]}),draftConfig(env),delivery),/not found/);
 await assert.rejects(makeEnquiryDraft({id},async(sql)=>({rows:sql.startsWith('SELECT')?[{document:doc}]:[{count:21}]}),draftConfig(env),delivery),/limit reached/);
});
test('Contact Inbox renders prefilled Desktop link and optional draft button; source data is not changed',async()=>{
 const {desk}=await import('../web/desk.js');
 class El {
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.value='new'}
  append(...items){this.children.push(...items)}
  prepend(...items){this.children.unshift(...items)}
  replaceChildren(...items){this.children=items}
 }
 const nodes=new Map(),beforeDoc=globalThis.document,beforeWindow=globalThis.window;
 const status=[],requests=[],opened=[];
 globalThis.document={createElement:tag=>new El(tag),getElementById:id=>{if(!nodes.has(id))nodes.set(id,new El('div'));return nodes.get(id)}};
 globalThis.window={open:()=>({opener:{},location:{replace:url=>opened.push(url)},close(){}})};
 try{
  let enabled=false;const original={id,document:{...doc,topic:'General enquiry'},created_at:'2026-12-15T00:00:00Z',resolved:false};
  const ui=desk({guard:fn=>fn,status:text=>status.push(text),button:(label,fn)=>Object.assign(new El('button'),{textContent:label,onclick:fn}),call:async(action,args)=>{requests.push([action,args]);if(action==='zohoDraftStatus')return {enabled};if(action==='createZohoDraft')return {created:true,url:'https://mail.zoho.in/zm/#mail/folder/drafts'};return [original]}});
  await ui.inbox();
  const getActions=()=>nodes.get('messages').children[0].children.at(-1);
  const plain=getActions().children[0];assert.equal(plain.textContent,'Reply by email');
  assert.equal(new URL(plain.href).searchParams.get('body'),enquiryReply(id,doc).text.replace(/\n/g,'\r\n'));
  enabled=true;await ui.inbox();
  const [rich,fallback]=getActions().children;assert.equal(rich.textContent,'Reply by email');assert.equal(fallback.textContent,'Desktop text reply');
  assert.equal(requests.filter(([a])=>a==='createZohoDraft').length,0);
  await rich.onclick();assert.deepEqual(opened,['https://mail.zoho.in/zm/#mail/folder/drafts']);
  assert.equal(rich.disabled,true);assert.equal(rich.textContent,'Branded draft saved');assert.match(status.at(-1),/unsent draft/);
  assert.deepEqual(requests.find(([a])=>a==='createZohoDraft')[1],{id});
  assert.equal(original.document.email,doc.email);
 }finally{globalThis.document=beforeDoc;globalThis.window=beforeWindow}
});
