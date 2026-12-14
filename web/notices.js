import {createEligibilityEditor} from './eligibility-editor.js';
import {canonicalSubject} from '../lib/subject-aliases.js';
import {searchPlan,subjectMatch} from '../lib/search-vocabulary.js';
import {applicationKinds,validateEligibility} from '../lib/eligibility.js';
import {csvRows} from './search-data.js';
import {jobFacts,metadata,kinds,regions,termKinds} from '../lib/academic.js';
import {originalFile,transfer} from './uploads.js';

const $=id=>document.getElementById(id);
const option=(value,label)=>new Option(label,value);
async function request(action,payload={},signal){
 const response=await fetch('/api/opportunities',{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed.');return data;
}
function download(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function notices({guard,status,role,navigate}){
 let active={},terms=[],page=1,loading=false,items=[],virtualOther=false;
 const form=$('notice-form'),field=k=>form.elements.namedItem(k);
 const eligibility=createEligibilityEditor(form);
 const noticeStatus=s=>{$('notice-message').textContent=s;status(s)};
 field('kind').replaceChildren(...Object.entries(kinds).map(([v,n])=>option(v,n)));
 field('region').replaceChildren(option('','All India'),...regions.map(r=>option(r,r)));
 $('notice-kind-filter').append(...Object.entries(kinds).map(([v,n])=>option(v,n)));
 const time=v=>v?new Date(new Date(v).getTime()+330*60000).toISOString().slice(0,16):'';
 let scroll=0,metricsVersion=0,termsRequest,termsUntil=0;
 let creationId,owner,dirty=false,draftTimer,renderTimer,lastDraft,sequence=0,reader,searchTimer,opening=0;
 const key=()=> 'kynetra:notice:'+owner+':'+(active.id||'new');
 function identify(value){owner=value}
 function checkpoint(){
  clearTimeout(draftTimer);
  if(!dirty)return true;
  if(loading||!owner)return false;
  try{
   const value=JSON.stringify(capture());
   if(value!==lastDraft)sessionStorage.setItem(key(),value);
   lastDraft=value;$('discard-notice').hidden=false;noticeStatus(navigator.onLine?'Saved locally in this tab':'Saved locally · Waiting for connection');
   return true;
  }catch{noticeStatus('Local save failed. Keep this tab open and retry.');return false}
 }
 function changed(){
  if(form.hidden||loading)return;
  validatePublish();dirty=true;clearTimeout(draftTimer);draftTimer=setTimeout(checkpoint,450);
  clearTimeout(renderTimer);renderTimer=setTimeout(preview,90);
 }
 function forget(){
  clearTimeout(draftTimer);clearTimeout(renderTimer);dirty=false;lastDraft=null;
  try{sessionStorage.removeItem(key())}catch{}
 }
 function leave(){
  if(loading)return false;
  if(dirty&&!checkpoint()){if(!confirm('Local save failed. Discard these changes?'))return false;forget()}
  return true;
 }
 addEventListener('pagehide',checkpoint);
 addEventListener('beforeunload',e=>{
  if(dirty||loading){checkpoint();e.preventDefault();e.returnValue=true}
 });
 function showList(){opening++;dirty=false;clearTimeout(draftTimer);clearTimeout(renderTimer);form.hidden=true;$('notice-list-pane').hidden=false;active={};requestAnimationFrame(()=>{if(form.hidden&&form.closest('[data-view]').hidden===false)window.scrollTo(0,scroll)})}
 function edit(n={}){
  if(!leave())return;
  if(form.hidden)scroll=window.scrollY;
  opening++;clearTimeout(renderTimer);dirty=false;lastDraft=null;active=n;creationId=n.id?null:crypto.randomUUID();
  try{
   const raw=owner&&sessionStorage.getItem(key());
   if(raw){
    const draft=JSON.parse(raw);
    if(!confirm('Recover the unfinished edits saved in this tab? Cancel to leave them untouched.'))return showList();
    if(draft.revision!==(n.revision||0))noticeStatus('The server copy changed. Review your recovered draft before saving.');
    creationId=draft.creationId||creationId;n={...n,...draft};active=n;dirty=true;lastDraft=raw;
   }
  }catch{noticeStatus('Draft recovery unavailable.')}
  $('discard-notice').hidden=!dirty;form.reset();virtualOther=!!n.include_others;$('match-result').textContent='';
  for(const [k,v] of Object.entries({searchTitle:'title',searchDescription:'description',verified:'verified',reference:'reference',application:'application',amendment:'amendment',other_subjects:'other_subjects'}))field(k).value=n.metadata?.[v]||'';
  for(const k of ['title','description','source_url','opens','closes','region','extracted_text'])field(k).value=n[k]||'';
  field('research_specialisations').value=Array.isArray(n.metadata?.research_specialisations)?n.metadata.research_specialisations.join('\n'):'';
  field('kind').value=n.kind||'phd';field('exam_group').value=n.metadata?.exam_group||'';field('exam_name').value=n.metadata?.exam_name||'';field('exam_stage').value=n.metadata?.exam_stage||'application';eligibility.load(n.metadata?.eligibility);field('state').value=n.state||'draft';field('publish_at').value=time(n.publish_at);
  const selected=new Set((n.terms||[]).map(t=>typeof t==='object'?t.id:t));for(const o of field('terms').options)o.selected=selected.has(Number(o.value));
  $('notice-pdf-name').textContent=n.pdf?'Official PDF attached':'';
  $('notice-delete').hidden=!n.id||role()!=='administrator';
  field('state').disabled=role()==='author';$('notice-publish').hidden=role()==='author';$('notice-save-state').hidden=role()==='author';$('notice-duplicate').hidden=!n.id;$('notice-heading').textContent=n.id?'Edit notification':'New notification';$('notice-verified').checked=false;$('notice-list-pane').hidden=true;form.hidden=false;drawPicks();preview();
 }
 function capture(){
  const data=Object.fromEntries(new FormData(form));
  return {metadata:{title:data.searchTitle,description:data.searchDescription,reference:data.reference,application:data.application,amendment:data.amendment,verified:data.verified,other_subjects:data.other_subjects,research_specialisations:String(data.research_specialisations||'').split(/[\n;]+/).map(s=>s.trim()).filter(Boolean),exam_group:data.exam_group,exam_name:data.exam_name,exam_stage:data.kind==='exam'?data.exam_stage:'',eligibility:applicationKinds.includes(data.kind)?eligibility.capture():null},eligibility_reconfirmed:field('eligibility_reconfirmed').checked,id:active.id,creationId,revision:active.revision||0,title:data.title,description:data.description,kind:data.kind,region:data.region,opens:data.opens,closes:data.closes,source_url:data.source_url,state:field('state').value,publish_at:data.publish_at?new Date(data.publish_at+':00+05:30').toISOString():null,terms:[...field('terms').selectedOptions].map(o=>Number(o.value)),include_others:virtualOther||!!data.other_subjects?.trim(),pdf:active.pdf||'',extracted_text:data.extracted_text};
 }
 function validatePublish(){
  const title=field('title').value,opens=field('opens').value,closes=field('closes').value;
  $('notice-publish').disabled=!title.trim()||!field('description').value.trim()||!(field('source_url').value.trim()||active.pdf)||!$('notice-verified').checked||(!!opens&&!!closes&&opens>closes);
 }
 function preview(){
  const p=$('notice-preview'),list=$('notice-checklist'),title=field('title').value,kind=field('kind').value,region=field('region').value,closes=field('closes').value,opens=field('opens').value;
  const selected=[...field('terms').selectedOptions].map(o=>terms.find(t=>t.id===Number(o.value))).filter(Boolean),org=selected.filter(t=>t.kind==='institution').map(t=>t.name).join(', '),subs=selected.filter(t=>t.kind==='subject').map(t=>t.name);if((virtualOther||field('other_subjects').value.trim())&&!subs.includes('Others'))subs.push('Others');
  $('notice-org').value=org; p.replaceChildren();
  const add=(cls,text)=>{const d=document.createElement('div');d.className=cls;d.textContent=text;p.append(d)};
  add('t',title||'Notification title');add('o',org||'Institute or organisation');add('m',[region||'All India',...subs].join(' · '));add('d',closes?'Last date '+closes:'No last date yet');
  $('exam-fields').hidden=false;$('exam-stage-label').hidden=kind!=='exam';$('eligibility-editor').hidden=!applicationKinds.includes(kind);
  const data=capture(),meta=metadata(data),out=$('notice-search-preview');
  out.replaceChildren();
  const line=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;out.append(el)};
  line('h3','Search preview');line('small','https://kynetra.in'+meta.path);line('p',meta.title);line('p',meta.description);
  line('h3','Social preview');const img=document.createElement('img');img.src='/social-card.png';img.alt='Kynetra Academic & Careers';img.loading='lazy';out.append(img);line('p',meta.title);
  line('p','Primary phrase · '+[org,subs[0],kinds[kind]].filter(Boolean).join(' '));
  line('p','Related topics and links · '+[...subs,region,kinds[kind]].filter(Boolean).join(' · '));
  line('p',data.state==='draft'||data.state==='deleted'?'Private':data.publish_at&&Date.parse(data.publish_at)>Date.now()?'Private until release':'Eligible for crawling after save. Indexing is not guaranteed.');
  const facts=jobFacts({...data,terms:selected,status:data.state==='published'&&(!data.publish_at||Date.parse(data.publish_at)<=Date.now())?'open':'unreleased'});
  line('p',kind==='phd'?'Article markup for doctoral admissions.':facts.eligible?'Eligible for JobPosting markup. Verify the employer and official dates.':'WebPage markup. JobPosting needs '+facts.missing.join(', ')+'.');
  if(['project','central','state'].includes(kind))line('small','Only for an individual verified vacancy, include separate lines in the description for “Original posting date: YYYY-MM-DD”, “Job location: City” and “Single job posting: yes”.');
  if(meta.title.length>80||meta.description.length>180)line('p','Long search text may be shortened. Consider a more concise summary.');
  const checks=[['Title',!!title.trim()],['Description',!!field('description').value.trim()],['Last date',!!closes],['Dates in order',!opens||!closes||opens<=closes],['Website or PDF attached',!!(field('source_url').value.trim()||active.pdf)],['Checked against the source',$('notice-verified').checked]];
  if(kind==='phd'||kind==='project')checks.splice(3,0,['Subject tags',!!subs.length]);
  checks.splice(1,0,['Institute or organisation',!!org]);
  if(applicationKinds.includes(kind))checks.push(['Official eligibility fully reviewed',!!data.metadata.eligibility?.verified&&!!data.metadata.eligibility?.complete],['Public questionnaire '+(data.metadata.eligibility?.enabled?'enabled':'hidden'),!data.metadata.eligibility?.enabled||!!data.metadata.eligibility?.verified&&!!data.metadata.eligibility?.complete]);
  if(kind==='exam')checks.push(['Examination group',!!data.metadata.exam_group]);
  list.replaceChildren(...checks.map(([label,ok])=>{const li=document.createElement('li'),i=document.createElement('i');li.className=ok?'y':'';i.textContent=ok?'✓':'○';li.append(i,label);return li}));
  validatePublish();
 }
 function drawSubjects(){
  const el=$('subject-table');el.replaceChildren();const table=document.createElement('table'),body=document.createElement('tbody');
  for(const t of terms.filter(t=>t.kind==='subject').sort((a,b)=>(a.name==='Others')-(b.name==='Others')||a.name.localeCompare(b.name))){const tr=body.insertRow();tr.insertCell().textContent=t.name;const cell=tr.insertCell(),b=document.createElement('button');b.type='button';b.textContent='Edit';b.onclick=()=>{$('term-kind').value=t.kind;termOptions();$('term-id').value=t.id;$('term-name').value=t.name;$('term-name').focus()};cell.append(b)}
  table.append(body);if(body.rows.length)el.append(table);else el.textContent='No subjects yet. Add a subject above.';
 }
 function drawPicks(){
  const options=[...field('terms').options],byId=new Map(options.map(o=>[Number(o.value),o]));
  const available=terms.filter(t=>t.kind==='subject').sort((a,b)=>(a.name==='Others')-(b.name==='Others')||a.name.localeCompare(b.name));
  if(!available.some(t=>t.name==='Others'))available.push({id:null,name:'Others',kind:'subject'});
  const render=(id,list,searchId)=>{
   const target=$(id),search=$(searchId).value.trim(),plan=searchPlan(search);target.replaceChildren();
   if(search)list=list.map(t=>({...t,rank:subjectMatch(t.name,plan).rank})).filter(t=>t.rank).sort((a,b)=>b.rank-a.rank||a.name.localeCompare(b.name));
   for(const t of list){

    const label=document.createElement('label'),check=document.createElement('input'),name=document.createElement('span');
    check.type='checkbox';check.checked=t.id===null?virtualOther:!!byId.get(t.id)?.selected;
    if(t.kind==='subject'&&t.name==='Others'&&field('other_subjects').value.trim())check.checked=true;
    name.textContent=t.kind==='subject'?t.name:t.kind+' · '+t.name;
    check.onchange=()=>{if(t.id===null)virtualOther=check.checked;else if(byId.has(t.id))byId.get(t.id).selected=check.checked;if(t.name==='Others'&&!check.checked&&field('other_subjects').value.trim()){check.checked=true;virtualOther=t.id===null;if(t.id!==null)byId.get(t.id).selected=true;}updatePickCount();preview()};
    label.append(check,name);target.append(label);
   }
   if(!target.childElementCount)target.textContent='No matching terms.';
  };
  render('subject-picks',available,'subject-pick-search');render('other-picks',terms.filter(t=>t.kind!=='subject'),'other-pick-search');updatePickCount();
 }
 function updatePickCount(){
  const ids=new Set([...field('terms').selectedOptions].map(o=>Number(o.value)));
  const selected=terms.filter(t=>t.kind==='subject'&&ids.has(t.id));
  const extra=(virtualOther||field('other_subjects').value.trim())&&!selected.some(t=>t.name==='Others');
  $('subject-pick-count').textContent=(selected.length+(extra?1:0))+' subjects selected';
 }
 $('subject-pick-search').oninput=drawPicks;$('other-pick-search').oninput=drawPicks;
 field('other_subjects').addEventListener('input',()=>{drawPicks();preview()});
 $('region-filter').append(...regions.map(r=>option(r,r)));
 function termOptions(){
  const filter=$('subject-filter'),previous=filter.value;
  filter.replaceChildren(option('','All subjects'),...terms.filter(t=>t.kind==='subject').map(t=>option(t.id,t.name)));
  filter.value=previous;
  const picked=new Set([...field('terms').selectedOptions].map(o=>o.value));
  field('terms').replaceChildren(...terms.map(t=>option(t.id,t.kind+' · '+t.name)));
  for(const o of field('terms').options)o.selected=picked.has(o.value);
  $('term-id').replaceChildren(option('','New term'),...terms.filter(t=>t.kind===$('term-kind').value).map(t=>option(t.id,t.name)));drawSubjects();drawPicks();if(!form.hidden)preview();
 }
 async function refresh(){
  clearTimeout(searchTimer);
  const id=++sequence;
  reader?.abort();reader=new AbortController();
  let result;
  try{result=await request('list',{subject:$('subject-filter').value,region:$('region-filter').value,order:$('order-filter').value,q:$('notice-filter').value,status:$('notice-status-filter').value,kind:$('notice-kind-filter').value,eligibility:$('eligibility-filter').value,omit_deleted:true,page},reader.signal)}
  catch(error){if(id!==sequence)return;throw error}
  if(id!==sequence)return;
  items=result.items;
  const table=document.createElement('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const label of ['','Title','Category','Status','Last date','Actions']){const th=document.createElement('th');th.textContent=label;head.append(th)}
  for(const n of items){
   const row=body.insertRow(),pick=document.createElement('input'),b=document.createElement('button');pick.type='checkbox';pick.value=n.id;pick.setAttribute('aria-label','Select '+n.title);pick.disabled=role()==='author'&&n.state!=='draft';row.insertCell().append(pick);
   b.type='button';b.className='notice-title';b.textContent=n.title;b.onclick=guard(async()=>{const id=++opening,full=await request('get',{id:n.id});if(id===opening&&!loading)edit(full)});const t=row.insertCell(),org=document.createElement('small');org.textContent=n.terms.filter(t=>t.kind==='institution').map(t=>t.name).join(', ');t.append(b,org);if(applicationKinds.includes(n.kind)){const review=document.createElement('small');review.style.display='block';review.textContent=n.eligibility_reviewed?'Eligibility reviewed':'Eligibility review needed';t.append(review)}
   row.insertCell().textContent=kinds[n.kind];const badge=document.createElement('span');badge.className='tag '+(n.status==='open'?'ok':n.status==='scheduled'?'wr':'');badge.textContent=n.status==='open'?'Published':n.status==='archived'?'Closed':n.status[0].toUpperCase()+n.status.slice(1);row.insertCell().append(badge);row.insertCell().textContent=n.closes||'Not set';
   const acts=row.insertCell(),dup=document.createElement('button');dup.type='button';dup.textContent='Duplicate';dup.onclick=guard(async()=>{const id=++opening,full=await request('get',{id:n.id});if(id===opening)edit({...full,id:undefined,revision:0,title:full.title+' (copy)',state:'draft',publish_at:null})});acts.append(dup);
   if(role()==='administrator'){const del=document.createElement('button');del.type='button';del.textContent='Delete';del.onclick=guard(async()=>{if(!confirm('Move this notice into deleted records?'))return;const full=await request('get',{id:n.id});await request('save',{notice:{...full,state:'deleted'}});await refresh();noticeStatus('Notification deleted.')});acts.append(' ',del)}
  }
  $('notice-list').replaceChildren(table);
  updateSelection();
  if(!items.length)$('notice-list').textContent='No matching notifications.';
  $('notice-prev').disabled=page<=1;$('notice-next').disabled=!result.more;
 }
 function selection(){
  const ids=new Set([...$('notice-list').querySelectorAll('input:checked')].map(o=>o.value));
  return items.filter(n=>ids.has(n.id)).map(({id,revision})=>({id,revision}));
 }
 function updateSelection(){
  const count=selection().length;
  $('notice-selection').hidden=!count;
  $('notice-count').textContent='Edit '+count+' selected notification'+(count===1?'':'s');
  if(!count)$('notice-selection').reset();
 }
 $('notice-list').onchange=updateSelection;
 $('notice-selection').onsubmit=guard(async event=>{
  event.preventDefault();
  const picked=selection();
  const changes={state:$('selection-state').value,opens:$('selection-opens').value,closes:$('selection-closes').value};
  if(!Object.values(changes).some(Boolean))throw Error('Choose an action or enter an application date.');
  if(!confirm('Apply these changes to '+picked.length+' selected notifications?'))return;
  const {updated}=await request('editSelected',{selection:picked,changes});
  if(picked.some(n=>n.id===active.id))form.hidden=true;
  await refresh();noticeStatus(updated+' notifications updated.');
 });
 async function loadTerms(){
  if(Date.now()<termsUntil)return;
  termsRequest??=request('terms').finally(()=>{termsRequest=null});
  const result=await termsRequest;
  if(terms!==result){terms=result;termOptions()}
  termsUntil=Date.now()+15000;
 }
 async function open(opts={}){
  if(!form.hidden&&!opts.id&&!opts.newNotice)return;
  if(!leave())return;
  showList();const ticket=++opening;$('taxonomy-tools').hidden=role()==='author';$('selection-state-label').hidden=role()==='author';
  if(opts.newNotice||opts.id){void guard(refresh)();await loadTerms()}
  else await Promise.all([refresh(),loadTerms()]);
  if(ticket!==opening)return;
  const notice=opts.id?await request('get',{id:opts.id}):null;
  if(ticket===opening&&(notice||opts.newNotice))edit(notice||{});
 }
 async function subjects(){$('taxonomy-tools').hidden=role()==='author';await loadTerms()}
 async function overview(){
  const id=++metricsVersion,metrics=$('metrics');
  metrics.setAttribute('aria-busy','true');
  if(!metrics.children.length)metrics.textContent='Loading overview…';
  let result;
  try{result=await request('overview')}
  catch{
   if(id!==metricsVersion)return;
   const retry=document.createElement('button');
   retry.type='button';retry.textContent='Retry overview';retry.onclick=guard(overview);
   metrics.replaceChildren('Overview unavailable. ',retry);
   return;
  }finally{if(id===metricsVersion)metrics.removeAttribute('aria-busy')}
  if(id!==metricsVersion)return;
  const values=[['Notifications','total'],['Published','published'],['Drafts','drafts'],['Scheduled','scheduled'],['Closing within 7 days','closing'],['Eligibility review needed','eligibility_pending']];
  $('metrics').replaceChildren(...values.map(([label,k])=>{const d=document.createElement('div'),b=document.createElement('strong');d.className='metric';b.textContent=result.counts[k]??0;d.append(b,label);return d}));
  const rows=(id,items,label)=>{const el=$(id);el.replaceChildren(...items.map(n=>{const b=document.createElement('button'),small=document.createElement('small');b.type='button';b.className='record';b.textContent=n.title;small.textContent=n.reason||n.status||'';b.append(small);b.onclick=()=>navigate('notifications',{id:n.id});return b}));if(!items.length){const p=document.createElement('p');p.className='empty';p.textContent=label;el.append(p)}};
  rows('recent',result.recent,'No notifications yet.');rows('notice-attention',result.attention,'Nothing to fix.');
 }
 $('notice-new').onclick=()=>edit();$('notice-find').onclick=guard(async()=>{page=1;await refresh()});
 for(const id of ['region-filter','subject-filter','order-filter','notice-status-filter','notice-kind-filter','eligibility-filter'])$(id).onchange=guard(async()=>{page=1;await refresh()});
 $('notice-filter').oninput=()=>{
  clearTimeout(searchTimer);sequence++;reader?.abort();
  searchTimer=setTimeout(guard(async()=>{page=1;await refresh()}),180);
 };
 $('notice-filter').onkeydown=e=>{if(e.key==='Enter')$('notice-find').click()};
 $('notice-prev').onclick=guard(async()=>{page--;await refresh()});$('notice-next').onclick=guard(async()=>{page++;await refresh()});
 $('check-match').onclick=guard(async()=>{
  const n=capture(),hits=await request('duplicates',{id:n.id||'',...metadata(n),source:n.source_url,reference:n.metadata.reference,raw:n.title});
  $('match-result').textContent=hits.length?'Review possible matches before publishing · '+hits.map(r=>r.title).join(' · '):'No matching title, description, reference or source in your workspace.';
 });
 form.addEventListener('click',e=>{
  if(e.target.closest('#eligibility-pathways button,#eligibility-add'))changed();
 });
 form.oninput=()=>{$('match-result').textContent='';changed()};form.onchange=changed;
 form.onsubmit=guard(async ev=>{ev.preventDefault();if(loading)return;
  if(field('kind').value==='exam'&&!field('exam_group').value)throw Error('Choose the examination family.');
  if(ev.submitter?.id==='notice-draft')field('state').value='draft';
  if(ev.submitter?.id==='notice-publish'){if(!$('notice-verified').checked)throw Error('Check the official source before publishing.');field('state').value='published'}
  if(field('state').value==='published'&&!$('notice-verified').checked)throw Error('Check the official source before publishing.');
  const data=capture();if(data.metadata.eligibility){const rules=validateEligibility(data.metadata.eligibility);if(rules.enabled&&(!rules.verified||!rules.complete))throw Error('Review and complete the official eligibility rules before enabling the public questionnaire, or uncheck Show Your eligibility.');}
  dirty=true;checkpoint();loading=true;form.inert=true;noticeStatus('Saving…');
  try{await request('save',{notice:{...data,id:data.id||creationId}})}
  catch(error){noticeStatus('Unable to save — '+error.message+' Review and retry.');return}
  finally{loading=false;form.inert=false}
  forget();showList();noticeStatus(data.state==='published'?'Notification published or scheduled.':'Notification saved.');
  await refresh();
 });
 $('notice-delete').onclick=guard(async()=>{if(!loading&&confirm('Move this notification into deleted records?')){
  checkpoint();loading=true;form.inert=true;
  try{await request('save',{notice:{...capture(),state:'deleted'}})}
  finally{loading=false;form.inert=false}
  forget();showList();await refresh();noticeStatus('Notification deleted.')}});
 $('notice-duplicate').onclick=()=>edit({...capture(),id:undefined,revision:0,title:field('title').value+' (copy)',state:'draft',publish_at:null,terms:[...field('terms').selectedOptions].map(o=>terms.find(t=>t.id===Number(o.value))).filter(Boolean)});
 $('discard-notice').onclick=()=>{
  if(!loading&&confirm('Discard the unsaved edits in this tab?')){forget();showList()}
 };
 $('notice-close').onclick=()=>{if(leave())showList()};
 field('file').onchange=guard(async()=>{
  const file=field('file').files[0];if(!file)return;
  if(loading)return;
  checkpoint();loading=true;
  const controller=new AbortController(),cancel=$('cancel-document');
  cancel.hidden=false;cancel.onclick=()=>controller.abort();
  const inputs=[...document.querySelectorAll('[data-view="notifications"] button:enabled:not(#cancel-document),[data-view="notifications"] input:enabled,[data-view="notifications"] select:enabled')];
  inputs.forEach(x=>x.disabled=true);
  try{
   noticeStatus('Checking PDF…');const ref=await originalFile(file,'pdf'),id=ref.slice(14);
   await transfer(id,file.slice(0,file.size,'application/pdf'),controller.signal,n=>noticeStatus('Uploading PDF · '+Math.round(100*n/file.size)+'%'));
   controller.signal.throwIfAborted();cancel.hidden=true;
   active={...active,pdf:id};$('notice-pdf-name').textContent=file.name;field('extracted_text').value='';
   try{const {extractPdf}=await import('/pdf-extract.js');const result=await extractPdf(file,noticeStatus);field('extracted_text').value=result.text;noticeStatus(result.message)}
   catch{noticeStatus('PDF attached. Text extraction was unavailable. Enter the description manually.')}
  }catch(error){noticeStatus(controller.signal.aborted?'Upload cancelled. Select the PDF to retry.':error.message)}
  finally{cancel.hidden=true;loading=false;inputs.forEach(x=>x.disabled=false);field('file').value='';changed()}
 });
 $('notice-bulk').onchange=guard(async ev=>{
  const file=ev.target.files[0];if(!file)return;ev.target.value='';
  if(file.size>3*1024*1024)throw Error('Choose a JSON batch up to 3 MiB.');
  const items=JSON.parse(await file.text());if(!Array.isArray(items))throw Error('Expected an array of notifications.');
  if(!confirm('Save '+items.length+' notifications using their supplied publication states?'))return;
  const {saved}=await request('bulk',{items});await refresh();noticeStatus(saved.length+' notifications saved.');
 });
 $('notice-csv').onchange=guard(async ev=>{
  const file=ev.target.files[0];if(!file)return;ev.target.value='';if(file.size>3*1024*1024)throw Error('Choose a file up to 3 MiB.');
  let items=[];if(file.name.toLowerCase().endsWith('.json')){items=JSON.parse(await file.text());if(!Array.isArray(items))throw Error('Expected a JSON array.');items=items.map(n=>({...n,id:undefined,revision:0,state:'draft',publish_at:null}))}else{
   const rows=csvRows(await file.text());
   const keys=(rows.shift()||[]).map(v=>v.trim().toLowerCase().replace(/^\uFEFF/,''));for(const values of rows){const m=Object.fromEntries(keys.map((k,i)=>[k,(values[i]||'').trim()]));if(!m.title)continue;const category=(m.kind||m.category||'').toLowerCase();const kind=/admit|hall ticket/.test(category)?'admit':/merit|result/.test(category)?'merit':/exam|gate|net|cuet/.test(category)?'exam':/project|research/.test(category)?'project':/central/.test(category)?'central':/state/.test(category)?'state':'phd';const rawNames=(m.subjects||'').split(/[;|]/).map(canonicalSubject).filter(Boolean),names=rawNames.map(s=>s.toLowerCase()),unknown=rawNames.filter(s=>!terms.some(t=>t.kind==='subject'&&t.name.toLowerCase()===s.toLowerCase()));const org=(m.organisation||m.organization||m.org||'').toLowerCase();items.push({title:m.title,kind,region:m.state==='All India'?'':m.state||m.region||'',opens:m.open||m.opens||null,closes:m.close||m.closes||m['last date']||null,description:m.description||m.summary||'',source_url:m.pdf||m['pdf url']||m.url||m.website||'',state:'draft',include_others:unknown.length>0,metadata:{other_subjects:unknown.join(', ').slice(0,1000),exam_group:m.exam_group|| (kind==='exam'?'other':''),exam_name:m.exam_name||''},terms:terms.filter(t=>(t.kind==='subject'&&names.includes(t.name.toLowerCase()))||(t.kind==='institution'&&t.name.toLowerCase()===org)).map(t=>t.id)})}
  }
  if(!items.length||items.length>100)throw Error('Import between 1 and 100 records.');if(!confirm('Import '+items.length+' notifications as drafts?'))return;const {saved}=await request('bulk',{items});await refresh();noticeStatus(saved.length+' drafts imported.');
 });
 $('notice-export').onclick=guard(async()=>{const full=[];for(const n of items)full.push(await request('get',{id:n.id}));download(full,'kynetra-notifications.json')});
 $('notice-template').onclick=()=>download([{kind:'phd',title:'',description:'',region:'',state:'draft',source_url:'',opens:null,closes:null,terms:[]}],'kynetra-notification-template.json');
 $('term-kind').replaceChildren(...termKinds.map(k=>option(k,k)));$('term-kind').onchange=()=>{termOptions();$('term-name').value=''};
 $('term-id').onchange=()=>{$('term-name').value=terms.find(t=>t.id===Number($('term-id').value))?.name||''};
 for(const [id,remove] of [['term-save',false],['term-delete',true]])$(id).onclick=guard(async()=>{
  const key=Number($('term-id').value)||null;if(remove&&(!key||!confirm('Remove this unused term?')))return;
  terms=await request('term',{kind:$('term-kind').value,id:key,name:$('term-name').value,remove});
  termOptions();$('term-name').value='';noticeStatus('Taxonomy updated.');
 });
 async function backups(){
  const all=await request('backups');$('db-snapshots').replaceChildren(option('','Choose a backup'),...all.map(b=>option(b.name,b.name.split('_')[0]+' · '+Math.ceil(b.size/1024)+' KB')));
 }
 $('db-backup').onclick=guard(async()=>{await request('backup');await backups();status('Private database backup created.')});
 $('db-list').onclick=guard(backups);
 $('db-restore').onclick=guard(async()=>{const name=$('db-snapshots').value;if(name&&confirm('Replace the current publishing database with this snapshot and revoke named sessions? A pre-restore snapshot will be retained.')){await request('restore',{name,confirm:name});location.reload()}});
 $('core-monitor').onclick=guard(async()=>{const s=await request('monitor');$('core-health').textContent='Database responded in '+s.query_ms+' ms · '+s.notifications+' notifications · '+s.scheduled+' scheduled · '+s.articles+' articles · '+new Date(s.checked_at).toLocaleString()});
 return {open,overview,subjects,identify,canLock:()=>!loading&&checkpoint(),locked:()=>{dirty=false}};
}
