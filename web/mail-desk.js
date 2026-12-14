import {eml,validateFile} from './mail-draft.js';
import {states,categories,brand,formatMail,ist,fill,address,safeURL,library,requiresReview} from '../lib/mail-format.js';
import {topics} from '../lib/editorial.js';

const $=id=>document.getElementById('mb-'+id);
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const row=(...children)=>{const r=node('div','','mb-row');r.append(...children);return r};
const badge=text=>node('span',text,'mb-badge');
const palette=['#2574dd','#5554cf','#d79512','#dd6c17','#a062cb','#0a9986','#25934b','#8991a2','#d23c41'];
const flag=text=>{
 const s=node('span',text,'mb-status');
 s.style.setProperty('--dot',palette[states.indexOf(text)]);return s;
};
const options=(select,list)=>select.replaceChildren(...list.map(v=>Array.isArray(v)?new Option(v[1],v[0]):new Option(v,v)));
const labels=[...new Set([...topics,...categories])].sort();
const defaults={templates:library,signature:'',footer:'',suggestions:{}};
const suggestions={'Incorrect notification':'t1','Incorrect deadline':'t1','Broken PDF':'t17','Technical issue':'t7','Advertising':'t6','Advertisement enquiry':'t6','Missing opportunity':'t11','Eligibility enquiry':'t4','Institutional submission':'t5','Website feedback':'t8','PhD admission enquiry':'t13','Research project enquiry':'t14','Government job enquiry':'t15','Examination enquiry':'t16'};
const msg=document.getElementById('messages');
const rail=document.querySelector('[data-page="inbox"]');
const split=document.querySelector('.mb-split');
const initials=name=>name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const summarize=(rows,k)=>rows.reduce((sum,r)=>sum+Number(r[k]||0),0);

export function mailDesk({call,status}){
 const form=$('compose'),f=k=>form.elements.namedItem(k),modal=$('modal'),thread=$('thread'),panel=$('dialog');
 const inform=text=>{status(text);$('flash').textContent=text};
 let offset=0,seq=0,selection=0,rows=[],stats=[],senders=[],current,active='',searchTimer,loaded=false,prefs=defaults,prefRev=0,changing=false;
 let draftRev=0,dirty=false,saveTimer,saving,composeKey='',confirmedTemplate=false,objectURL,mobileScroll=0;
 function error(e){inform(e.message||'Operation unavailable. Please retry.');if(modal.open)panel.prepend(node('p',e.message,'mb-hint'))}
 const run=fn=>async event=>{
  const b=event?.currentTarget;
  if(b?.dataset.pending)return;
  if(b)b.dataset.pending='1';
  try{await fn(event)}catch(e){error(e)}finally{if(b)delete b.dataset.pending}
 };
 const btn=(label,fn,cls='')=>{const b=node('button',label,cls);b.type='button';b.onclick=run(fn);return b};
 const on=(id,fn)=>$(id).onclick=run(fn);
 function dialog(title,...content){
  $('title').textContent=title;panel.replaceChildren(...content);if(!modal.open)modal.showModal();
 }
 on('dismiss',()=>modal.close());
 options($('filter'),['Active','All',...states]);options($('topic'),[['','All categories'],...labels]);options($('action'),states);
 function counts(){
  rail.textContent='Contact inbox'+(summarize(stats,'unread')?' · '+summarize(stats,'unread'):'');
  $('counts').replaceChildren(...[['All enquiries','total','All'],['Unread','unread','Unread'],['Awaiting reply','waiting','Awaiting reply'],['Resolved','resolved','Resolved']].map(([label,k,v])=>{
   const b=btn(label,()=>{$('filter').value=v;return reload()});b.append(node('b',summarize(stats,k)));b.setAttribute('aria-pressed',String($('filter').value===v));return b;
  }));
 }
 on('stats',()=>{
  const replies=summarize(stats,'replies');
  dialog('Inbox insights',node('p','Today · '+summarize(stats,'today')+'   /   This month · '+summarize(stats,'month')+'   /   Total · '+summarize(stats,'total')),
   node('p','Average time to first manual reply record · '+(replies?Math.round(summarize(stats,'elapsed')/60/replies)+' min':'No confirmed records')),
   ...stats.map(r=>row(badge(r.category),node('strong',r.total))));
 });
 const threads=new Map();
 const selected=()=>[...msg.querySelectorAll('input:checked')].map(el=>rows.find(r=>r.id===el.value));
 function check(){const n=selected().length;$('bulk').hidden=!n;$('all').checked=!!n&&n===rows.length;$('all').indeterminate=!!n&&n<rows.length}
 $('all').onchange=()=>{for(const el of msg.querySelectorAll('input'))el.checked=$('all').checked;check()};
 on('apply',async()=>{const list=selected();if(list.length&&confirm('Change '+list.length+' selected enquiries to '+$('action').value+'?'))await mutate('status',$('action').value,list)});
 function highlight(){for(const item of msg.children)item.classList.toggle('current',item.dataset.id===active)}
 function display(){
  msg.replaceChildren();
  for(const r of rows){
   const wrap=node('div','','mb-item'),box=node('input'),b=btn('',()=>open(r.id),'mb-open');
   box.type='checkbox';box.value=r.id;box.setAttribute('aria-label','Select '+r.subject);box.onchange=check;
   wrap.dataset.id=r.id;
   const stamp=new Date(r.created_at),time=node('time',stamp.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}));time.title=ist(stamp);
   b.append(row(node('span',initials(r.name),'mb-avatar'),node('strong',r.name),time),node(r.status==='Unread'?'strong':'span',r.subject),node('small',r.preview),row(badge(r.category),flag(r.status)));
   if(r.important)b.lastChild.append(badge('Important'));
   b.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();(e.key==='ArrowUp'?wrap.previousElementSibling:wrap.nextElementSibling)?.querySelector('button')?.focus()}};
   wrap.append(box,b);msg.append(wrap);
  }
  if(!rows.length)msg.append(node('p','No messages in this view.','mb-empty'));
  check();highlight();
 }
 async function reload(reset=true,totals=false){
  clearTimeout(searchTimer);if(reset)offset=0;
  const ticket=++seq;
  msg.setAttribute('aria-busy','true');
  try{
   if(totals)threads.clear();
   const result=await call('mailList',{offset,status:$('filter').value,category:$('topic').value,search:$('search').value.trim(),date:$('date').value,oldest:!!$('order').selectedIndex,important:$('priority').checked,stats:totals||!loaded});
   if(ticket!==seq)return;
   if(result.stats){$('direct').hidden=!result.deliveryMode;stats=result.stats;senders=result.senders;loaded=true}
   if(!result.rows.length&&offset){offset-=25;return reload(false)}
   rows=result.rows;counts();display();
   $('page').textContent='Page '+(offset/25+1);document.getElementById('inbox-prev').disabled=!offset;document.getElementById('inbox-next').disabled=!result.more;
   if(reset)msg.scrollTop=0;
  }finally{if(ticket===seq)msg.removeAttribute('aria-busy')}
 }
 const search=run(()=>reload());
 $('search').oninput=()=>{clearTimeout(searchTimer);seq++;searchTimer=setTimeout(search,150)};
 for(const id of ['filter','topic','date','priority','order'])$(id).onchange=search;
 on('clear',()=>{for(const id of ['filter','topic','order'])$(id).selectedIndex=0;$('date').value=$('search').value='';$('priority').checked=false;return reload()});
 on('refresh',async()=>{await reload(false,true);if(active)await open(active,true)});
 document.getElementById('inbox-prev').onclick=run(()=>{offset=Math.max(0,offset-25);return reload(false)});
 document.getElementById('inbox-next').onclick=run(()=>{offset+=25;return reload(false)});
 async function mutate(kind,value,list=[current]){
  if(changing||form.inert&&kind!=='manual')return;
  changing=true;
  try{
   const items=list.map(x=>({id:x.id,version:x.version??x.document?.desk?.version??0}));
   await call('mailChange',{kind,value,items});
   if(kind==='manual')resetComposer();
   if(kind==='note')notes.delete(items[0].id);
   inform(kind==='manual'?'Manual action recorded. Delivery unverified.':'Enquiry updated.');
   await Promise.all([reload(false,true),items.some(i=>i.id===active)?open(active,true):null]);
  }finally{changing=false}
 }
 const copy=async text=>{await navigator.clipboard.writeText(text);inform('Copied to clipboard.')};
 const notes=new Map();
 function render(){
  const {document:d,created_at,ref,resolved}=current,m=d.desk||{},state=resolved?'Resolved':m.status||'Unread';
  const actions=row(btn('Reply via Mail',()=>compose(false),'primary'),btn('Forward',()=>compose(true)),btn(resolved?'Reopen':'Resolve',()=>mutate('status',resolved?'Open':'Resolved')),btn(m.important?'Unmark important':'Mark important',()=>mutate('important',!m.important)));
  const more=node('details'),controls=row(),category=node('select'),stateBox=node('select');
  options(category,labels);category.value=m.category||d.topic;category.setAttribute('aria-label','Assign category');
  options(stateBox,states);stateBox.value=state;stateBox.setAttribute('aria-label','Change status');
  controls.append(category,btn('Assign',()=>mutate('category',category.value)),stateBox,btn('Update status',()=>mutate('status',stateBox.value)));
  more.append(node('summary','More actions'),controls,row(btn('Copy email address',()=>copy(d.email)),btn('Copy enquiry ID',()=>copy(ref)),btn(state==='Unread'?'Mark read':'Mark unread',()=>mutate('status',state==='Unread'?'Open':'Unread')),btn(state==='Trash'?'Restore':'Move to trash',()=>mutate('status',state==='Trash'?'Open':'Trash')),btn('Mark spam',()=>mutate('status','Spam'))));
  const header=node('div');header.append(node('h2',d.subject),node('small',ref));
  const sender=node('div');sender.append(node('strong',d.name),node('p',d.email),node('time',ist(created_at)));
  thread.replaceChildren(header,row(badge(m.category||d.topic),flag(state),badge(m.important?'Important':'Normal priority')),actions,more,row(node('span',initials(d.name),'mb-avatar'),sender),node('p',d.message,'mb-letter'));
  if(m.pendingMail){
   const pending=m.history?.find(x=>x.attempt===m.pendingMail);
   const uncertain=pending?.state==='unknown'||pending?.state==='sending'&&Date.now()-Date.parse(pending.at)>900000;
   thread.append(node('p','Submission pending or uncertain. Check Zoho Sent before any further action.','mb-hint'));
   if(uncertain)thread.append(btn('Review uncertain submission',()=>{
    if(confirm('Have you checked Zoho Sent? Unlocking will not send anything or confirm delivery. If the email was sent, record it manually.'))return mutate('reconcile',m.pendingMail);
   }));
  }
  if(safeURL(d.url)){const a=node('a','View related link · '+new URL(d.url).hostname+' ↗');a.href=safeURL(d.url);a.target='_blank';a.rel='noopener noreferrer';thread.append(a)}
  for(const event of m.history||[]){
   const item=node('div','','mb-event '+event.type);
   item.append(node('small',(event.type==='provider'?({sending:'Sending',submitted:'Submitted to Zoho · delivery unverified',failed:'Submission failed',unknown:'Unknown · check Sent',reviewed:'Submission reviewed'}[event.state]+' · '+event.to):event.type==='note'?'Private note':event.type==='manual'?'Manual record · delivery unverified · '+event.to:'Change')+' · '+event.actor+' · '+ist(event.at)),node('p',event.text));thread.append(item);
  }
  const note=node('textarea');note.value=notes.get(current.id)||'';note.oninput=()=>notes.set(current.id,note.value);note.placeholder='Add a private note…';note.rows=2;note.maxLength=4000;note.setAttribute('aria-label','Private note');
  thread.append(note,btn('Add private note',()=>{if(note.value.trim())return mutate('note',note.value)}));
 }
 async function open(id,refresh=false){
  if(!refresh&&id===active&&current&&rows.find(r=>r.id===id)?.version===(current.document.desk?.version||0)){split.classList.add('reading');if($('back').offsetWidth)$('reader').scrollIntoView({block:'start'});return}
  if(!refresh&&(form.inert||changing||opening))return;
  const ticket=++selection;
  if(id!==active){
   if(changing)return;
   form.inert=true;
   try{await flush()}finally{form.inert=false}
  }
  if(ticket!==selection)return;
  const previous=active;
  if(!refresh){mobileScroll=msg.scrollTop;split.classList.add('reading')}
  if(previous!==id){
   active=id;highlight();current=null;resetComposer();thread.replaceChildren(node('p','Loading conversation…'));$('reader').scrollTop=0;
  }
  const cache=threads.get(id),summary=rows.find(r=>r.id===id);
  let data;
  try{data=!refresh&&cache&&cache.until>Date.now()&&summary?.version===(cache.data.document.desk?.version||0)?cache.data:await call('mailThread',{id})}
  catch(e){
   if(ticket===selection&&!current)thread.replaceChildren(btn('Retry conversation',()=>open(id,true)));
   throw e;
  }
  if(ticket!==selection||active!==id)return;
  if(cache?.data!==data){
   if(threads.size>=12)threads.delete(threads.keys().next().value);
   threads.set(id,{data,until:Date.now()+15000});
  }
  current=data;render();
  if(!refresh&&$('back').offsetWidth)$('reader').scrollIntoView({block:'start'});
 }
 on('back',()=>{split.classList.remove('reading');msg.scrollTop=mobileScroll;msg.querySelector('.current button')?.focus({preventScroll:true})});
 const fields=['to','from','cc','bcc','subject','greeting','body','signature','template'];
 function savedAt(row){return row.changed_at?' · '+ist(row.changed_at):''}
 function resetComposer(){
  clearTimeout(saveTimer);URL.revokeObjectURL(objectURL);
  composeKey='';dirty=false;form.hidden=true;form.reset();$('file').replaceChildren();
 }
 function read(){
  return {...Object.fromEntries(fields.map(k=>[k,f(k).value])),ref:current.ref,hasFile:!!f('file').files.length||!!$('file').querySelector('button'),footer:prefs.footer,disclaimer:f('disclaimer').checked,correction:confirmedTemplate};
 }
 async function flush(){
  clearTimeout(saveTimer);
  if(saving){await saving;return flush()}
  if(!dirty||!composeKey)return;
  const id=composeKey,value=read();
  $('saved').textContent='Saving…';dirty=false;
  saving=call('mailDraft',{id,value,revision:draftRev}).then(r=>{
   draftRev=r.revision;$('saved').textContent=dirty?'Unsaved changes':'Draft saved'+savedAt(r);
  }).catch(e=>{dirty=true;$('saved').textContent='Save failed · retry before leaving';throw e}).finally(()=>saving=null);
  await saving;
  if(dirty)await flush();
 }
 function changed(){
  f('confirmed').checked=false;
  dirty=true;$('saved').textContent='Unsaved changes';clearTimeout(saveTimer);
  saveTimer=setTimeout(run(flush),500);
 }
 window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=true}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)void flush().catch(error)});
 form.oninput=e=>{
  if(e.target!==f('confirmed'))changed();
 };form.onsubmit=e=>e.preventDefault();on('save',flush);
 function values(){
  const {document:d,ref,actor,notice}=current;
  return {'Recipient Name':d.name||'Reader','Recipient Email':d.email,'Enquiry ID':ref,'Enquiry Subject':d.subject,'Enquiry Category':d.desk?.category||d.topic,'Notification Title':notice?.title,'Notification URL':notice?.url,'Official URL':safeURL(notice?.official),'Current Date':ist(Date.now(),false),'Current Year':String(new Date(Date.now()+19800000).getUTCFullYear()),'Administrator Name':actor,'Verified Official Business Email':f('from').value};
 }
 function choose(){
  const templates=prefs.templates.filter(t=>!t.disabled);
  options(f('template'),templates.map(t=>[t.id,t.name]));
  const topic=current.document.desk?.category||current.document.topic;
  const suggested=prefs.suggestions[topic]||suggestions[topic]||'t0';
  if(templates.some(t=>t.id===suggested))f('template').value=suggested;
 }
 let opening=false;
 async function compose(forward){
  if(opening||!current||form.inert||changing)return;
  opening=true;
  try{
   const id=active,d=current.document;
   if(composeKey!==id){
    const draft=await call('mailDraft',{id});
    if(active!==id||!current)return;
    form.reset();choose();
    options(f('from'),senders.length?senders:[['','Select verified account in Zoho']]);
    draftRev=draft.revision;composeKey=id;confirmedTemplate=false;
    f('to').value=d.email;f('subject').value='Re: '+d.subject.replace(/[\r\n]+/g,' ')+' | '+brand+' ['+current.ref+']';
    f('greeting').value='Dear '+(d.name||'Reader')+',';
    f('signature').value=prefs.signature||'Kynetra Support Team';
    f('disclaimer').checked=true;
    if(draft.payload){
     for(const k of fields)if(typeof draft.payload[k]==='string'&&(k!=='from'||senders.includes(draft.payload.from)))f(k).value=draft.payload[k];
     if(draft.payload.from!==f('from').value)changed();
     if(draft.payload.hasFile){$('file').textContent='This draft had an attachment. Reselect it or explicitly clear it before sending.';$('file').append(btn('Clear missing attachment',()=>{$('file').replaceChildren();changed()}))}
     confirmedTemplate=!!draft.payload.correction||requiresReview({id:draft.payload.template});f('disclaimer').checked=draft.payload.disclaimer;
    }
    if(!draft.payload?.hasFile)$('file').replaceChildren();$('saved').textContent=draft.payload?'Draft restored'+savedAt(draft):'';
   }
   if(!forward&&f('subject').value.startsWith('Fwd: ')){
    inform('Forward draft restored. Discard this draft to start a customer reply.');
   }
   if(forward){
    if(!confirm('Forward only the original message to an authorised recipient? This replaces the current reply draft.'))return;
    f('to').value=f('cc').value=f('bcc').value='';f('subject').value=f('subject').value.replace(/^Re: /,'Fwd: ');
    f('file').value='';URL.revokeObjectURL(objectURL);$('file').replaceChildren();f('greeting').value='Dear colleague,';f('body').value=d.message;confirmedTemplate=false;changed();
   }
   $('confirm').hidden=!confirmedTemplate;$('compose-title').textContent=f('subject').value.startsWith('Fwd: ')?'Forward draft':'Reply via Mail';
   form.hidden=false;form.scrollIntoView({block:'nearest'});f('body').focus();
  }finally{opening=false}
 }
 on('insert',()=>{
  const t=prefs.templates.find(t=>t.id===f('template').value&&!t.disabled);
  if(!t)return;
  if(f('body').value&&!confirm('Replace the response with this template?'))return;
  f('body').value=fill(t.body,values());f('signature').value=prefs.signature||'Kynetra '+t.team+' Team';
  confirmedTemplate=requiresReview(t);$('confirm').hidden=!confirmedTemplate;f('confirmed').checked=false;changed();
 });
 const edit=(before,after='',list=false)=>{
  const area=f('body'),s=area.value.slice(area.selectionStart,area.selectionEnd);
  area.focus();
  const value=list?(s||'Item').split('\n').map((x,i)=>(before==='1.'?(i+1)+'. ':'- ')+x).join('\n'):before+(s||'text')+after;
  if(!document.execCommand('insertText',false,value))area.setRangeText(value,area.selectionStart,area.selectionEnd,'end');
  changed();
 };
 for(const [name,fn] of [
  ['Bold',()=>edit('**','**')],['Italic',()=>edit('_','_')],['Underline',()=>edit('~','~')],
  ['Link',()=>{const url=safeURL(prompt('Enter an HTTPS link'));if(url)edit('[',']('+url+')')}],
  ['1. List',()=>edit('1.','',true)],['• List',()=>edit('-','',true)],['Paragraph',()=>edit('\n\n')],
  ['Undo',()=>{f('body').focus();document.execCommand('undo')}],['Redo',()=>{f('body').focus();document.execCommand('redo')}],
  ['Clear formatting',()=>{f('body').value=f('body').value.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/(^|\s)([_~])([^_~]+)\2(?=\s|$)/g,'$1$3').replace(/^(?:- |\d+\. )/gm,'');changed()}],
  ['Official link',()=>{const url=safeURL(prompt('Verify the official notice URL before inserting it.',current.document.url||''));if(url){f('body').value=f('body').value.includes('{{Official URL}}')?f('body').value.replaceAll('{{Official URL}}',()=>url):f('body').value+'\n[Official notification]('+url+')';changed()}}],
  ['Signature',()=>{f('signature').value=prefs.signature||'Kynetra Support Team';changed()}]
 ])$('format').append(btn(name,fn));
 function validate(){
  const d=read();
  if(!composeKey||!current||composeKey!==active||!d.subject.trim()||!d.greeting.trim()||!d.signature.trim()||!form.reportValidity()||![d.to,...[d.cc,d.bcc].filter(Boolean).flatMap(x=>x.split(',').map(s=>s.trim()))].every(address)||/[\r\n\x00-\x1f]/.test(d.subject)||!d.body.trim())throw Error('Check recipients, subject and response.');
  if(confirmedTemplate&&!f('confirmed').checked)throw Error('Verify the stated outcome before continuing.');
  const mail=formatMail(d);
  if(/[{}]{2}/.test(mail.text+d.subject))throw Error('Replace every placeholder before handing off the reply.');
  return {d,...mail};
 }
 function preview(d){
  const frame=node('iframe');frame.title='Email preview';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';
  frame.srcdoc='<meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src https://kynetra.in '+location.origin+'; style-src \'unsafe-inline\'; script-src \'none\'">'+formatMail(d).html.replace('https://kynetra.in/apple-touch-icon.png','/apple-touch-icon.png');
  dialog('Email preview',row(btn('Desktop',()=>frame.style.width='100%'),btn('Mobile',()=>frame.style.width='360px')),node('strong',d.subject),frame);
 }
 on('preview',()=>preview(read()));
 on('recipient',()=>copy(validate().d.to));
 on('subject',()=>copy(validate().d.subject));
 on('plain',()=>copy(validate().text));
 async function copyFormatted(openZoho=false){
  const {text,html}=validate();
  if(!window.ClipboardItem||!navigator.clipboard?.write)throw Error('Formatted clipboard unavailable. Use Copy plain text.');
  if(openZoho&&current.document.desk?.pendingMail)throw Error('Check the pending submission in Zoho Sent first.');
  const write=navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})]);
  if(openZoho)window.open('https://mail.zoho.in/zm/#compose','_blank','noopener,noreferrer');
  try{await write}catch{throw Error('Copy failed. Return here and use Copy formatted email or Copy plain text before pasting.')}
  inform('Formatted reply copied. Paste it into Zoho first. If the tab was blocked, use New Zoho message.');
 }
 on('copy',()=>copyFormatted());
 on('zoho',()=>copyFormatted(true));
 on('eml',async()=>{
  const result=validate(),data=await eml(result,f('file').files[0]);
  const a=node('a');a.download=result.d.ref+'.eml';
  a.href=URL.createObjectURL(new Blob([data],{type:'message/rfc822'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  inform('Local draft exported. Check the sender and attachment before sending.');
 });
 let handoff=0;
 on('mail',()=>{
  const {d,text}=validate();if(Date.now()-handoff<2000)return;
  const parts={subject:d.subject,body:text};if(d.cc)parts.cc=d.cc;if(d.bcc)throw Error('Add Bcc privately in your mail app. Remove it here before opening a mail link.');
  const url='mailto:'+encodeURIComponent(d.to).replace('%40','@')+'?'+Object.entries(parts).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
  if(url.length>2000)throw Error('Reply too long for a mail link. Copy it into Zoho.');
  handoff=Date.now();location.href=url;inform('Check your mail app. No delivery has been recorded.');
 });
 async function discard(){
  await flush();
  const id=composeKey;if(!id)return;
  const r=await call('mailDraft',{id,revision:draftRev,value:null});
  if(composeKey===id)resetComposer();
 }
 on('discard',async()=>{
  if(!confirm('Discard this reply draft?'))return;
  form.inert=true;
  try{await discard()}finally{form.inert=false}
 });
 async function log(resolve){
  if(changing||form.inert||!composeKey)return;
  const {d,text}=validate();
  if(resolve&&d.to!==current.document.email)throw Error('Only a reply to the original sender can resolve this enquiry.');
  if(!confirm('Have you already sent this exact reply to '+d.to+' outside Studio? This only records your confirmation.'))return;
  form.inert=true;
  try{await flush();await mutate('manual',{text,to:d.to,subject:d.subject,resolve,draftRevision:draftRev})}finally{form.inert=false}
 }
 async function send(resolve){
  if(changing||form.inert||!composeKey||$('direct').hidden)return;
  const {d}=validate(),id=composeKey,version=current.document.desk?.version||0;
  if($('file').querySelector('button')||d.hasFile||d.cc||d.bcc||d.to!==current.document.email||!d.from)throw Error('Use Zoho for attachments, additional recipients or forwarding.');
  if(!confirm('Submit this reply from '+d.from+' to '+d.to+(resolve?' and resolve on provider acceptance?':'?')))return;
  form.inert=true;
  try{
   await flush();
   let result;
   try{result=await call('mailSend',{id,revision:draftRev,version,resolve,reviewed:f('confirmed').checked})}
   catch(e){throw Error((e.message||'Submission not confirmed.')+' Check Sent and refresh before retrying.')}
   if(result.state==='submitted')resetComposer();
   inform(result.state==='submitted'?'Submitted to Zoho. Delivery unverified.':result.state==='failed'?'Submission failed. Draft retained.':'Unknown submission status. Check Zoho Sent before continuing.');
   await Promise.all([reload(false,true),open(id,true)]);
  }finally{form.inert=false}
 }
 on('send',()=>send(false));on('send-close',()=>send(true));
 on('log',()=>log(false));on('close',()=>log(true));
 f('file').onchange=run(async()=>{
  URL.revokeObjectURL(objectURL);$('file').replaceChildren();
  const file=f('file').files[0];if(!file)return;
  try{await validateFile(file)}catch(e){f('file').value='';throw e}
  objectURL=URL.createObjectURL(file);const a=node('a','Preview '+file.name);a.href=objectURL;a.target='_blank';a.rel='noopener';$('file').append(a);
 });
 async function loadPrefs(){
  const settings=await call('mailSettings');prefs=settings.payload||defaults;prefRev=settings.revision;
 }
 on('settings',async()=>{
  await loadPrefs();
  const draft=structuredClone(prefs),list=node('select'),name=node('input'),body=node('textarea'),team=node('input'),signature=node('input'),footer=node('textarea'),category=node('select'),disabled=node('input'),defaultFor=node('select');
  const label=(text,control)=>{const l=node('label',text);l.append(control);return l};
  let t;body.rows=7;signature.value=draft.signature;footer.value=draft.footer;disabled.type='checkbox';
  options(category,labels);
  function suggest(){defaultFor.value=draft.suggestions[category.value]||''}
  function displayTemplate(id){
   t=draft.templates.find(x=>x.id===id)||draft.templates[0];
   options(list,draft.templates.map(x=>[x.id,x.name+(x.disabled?' (disabled)':'')]));
   options(defaultFor,[['','Automatic'],...draft.templates.filter(x=>!x.disabled).map(x=>[x.id,x.name])]);suggest();
   list.value=t.id;name.value=t.name;team.value=t.team;body.value=t.body;disabled.checked=!!t.disabled;
  }
  list.onchange=()=>displayTemplate(list.value);category.onchange=suggest;
  defaultFor.onchange=()=>draft.suggestions[category.value]=defaultFor.value;
  name.oninput=()=>t.name=name.value;team.oninput=()=>t.team=team.value;body.oninput=()=>t.body=body.value;disabled.onchange=()=>{t.disabled=disabled.checked;displayTemplate(t.id)};
  function add(dup){const item={...(dup?t:library.at(-1)),confirm:dup&&requiresReview(t),name:dup?t.name+' copy':'New template',id:crypto.randomUUID()};draft.templates.push(item);displayTemplate(item.id)}
  displayTemplate();
  const sample=node('div');
  dialog('Email templates',label('Template',list),row(btn('New',()=>add(false)),btn('Duplicate',()=>add(true)),btn('Restore defaults',()=>{if(confirm('Replace all templates with the originals? Save to apply.')){draft.templates=structuredClone(library);draft.suggestions={};displayTemplate()}})),
   row(label('Template name',name),label('Team',team),label('Disabled ',disabled)),label('Response',body),
   node('small','Use {{Recipient Name}}, {{Recipient Email}}, {{Enquiry ID}}, {{Enquiry Subject}}, {{Enquiry Category}}, {{Notification Title}}, {{Notification URL}}, {{Official URL}}, {{Current Date}}, {{Current Year}}, {{Administrator Name}} or {{Verified Official Business Email}}. Verify missing details manually.'),
   row(label('Category',category),label('Suggested template',defaultFor)),
   label('Custom signature · leave empty for team defaults',signature),label('Additional footer',footer),
   node('p','Approved sender identities · '+(senders.join(', ')||'No verified sender configured. Choose the official account in Zoho.')),
   row(btn('Preview template',()=>{
    const frame=node('iframe');frame.title='Template preview';frame.setAttribute('sandbox','');
    frame.srcdoc=formatMail({ref:current?.ref||'Preview',greeting:'Dear '+(current?.document.name||'Reader')+',',body:fill(body.value,current?values():{}),signature:signature.value||'Kynetra '+team.value+' Team',footer:footer.value,from:senders[0],disclaimer:true}).html;sample.replaceChildren(frame);
   }),btn('Save settings',async()=>{
    if(draft.templates.some(x=>!x.name.trim()||!x.team.trim()))throw Error('Complete all names and teams.');
    draft.signature=signature.value;draft.footer=footer.value;
    const saved=await call('mailSettings',{value:draft,revision:prefRev});
    prefs=draft;prefRev=saved.revision;if(current)choose();modal.close();inform('Email settings saved.');
   },'primary')),sample);
 });
 const inbox=async()=>{
  if(!loaded)thread.replaceChildren(node('p','Select an enquiry to read the conversation.','mb-empty'));
  await Promise.all([reload(false,true),loadPrefs()]);
 };
 inbox.flush=async()=>{
  try{await flush()}catch(e){
   if(!confirm('The reply could not be saved. Lock Studio and lose the unsaved changes?'))throw e;
   dirty=false;
  }
 };return inbox;
}
