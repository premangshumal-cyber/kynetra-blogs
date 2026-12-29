import {searchData} from './search-data.js';
import {enquiryReply,zohoDrafts} from '../lib/enquiry-reply.js';
const $=id=>document.getElementById(id);
function el(tag,value){const node=document.createElement(tag);node.textContent=value;return node}
function link(label,href){const node=el('a',label);node.href=href;node.target='_blank';node.rel='noopener';return node}
export function desk({guard,status,button,call}){
 const papers=$('paper-manager');
 if(papers)papers.ontoggle=()=>{if(papers.open)import('/papers.js').then(m=>{papers.ontoggle=null;m.setup(papers,call,guard)})};
 let record,key,offset=0;
 const fields=['title','heading','body','seoTitle','description','email'];
 const values=()=>Object.fromEntries(fields.map(k=>[k,$('page-'+k).value.trim()]));
 function preview(){
  const doc=values(),target=$('page-copy');
  target.replaceChildren(el('strong',doc.seoTitle),el('p',doc.description),el('hr',''),el('h2',doc.heading));
  for(const part of doc.body.split(/\n\s*\n/)){
   const [heading,...body]=part.split('\n');
   if(heading.startsWith('## '))target.append(el('h3',heading.slice(3)),el('p',body.join('\n')));
   else target.append(el('p',part));
  }
  if(key==='contact')target.append(el('p','The live enquiry form follows this text. '+doc.email));
 }
 function fill(doc){for(const k of fields)$('page-'+k).value=doc[k]||'';preview()}
 function showPage(r){
  record=r;fill(r.draft);
  $('page-status').textContent=(r.live?'Published '+r.live.updated:'Default page live')+' · Revision '+r.revision+(Number(r.revision)&&fields.some(k=>(r.live?.[k]||'')!==(r.draft[k]||''))?' · Draft saved':'');
  $('page-link').href='/'+key;$('contact-email').hidden=key!=='contact';
  $('page-revisions').replaceChildren(...r.history.map((d,i)=>button('Restore '+(d.updated||'earlier version')+' · '+d.title+' (#'+(Number(r.revision)-i-1)+')',()=>{fill(d);status('Previous version loaded for review.')})));
  if(!r.history.length)$('page-revisions').textContent='No previous versions.';
 }
 async function pages(){
  const slug=$('page-key').value;record=null;
  const r=await call('page',{slug});
  if(slug!==$('page-key').value)return;
  key=slug;showPage(r);
 }
 $('page-key').onchange=guard(pages);$('load-page').onclick=guard(pages);
 for(const k of fields)$('page-'+k).oninput=preview;
 for(const [id,publish]of [['save-page',false],['publish-page',true]])$(id).onclick=guard(async()=>{
  if(!record||key!==$('page-key').value)throw Error('Load this page first.');
  const slug=key;
  const r=await call('savePage',{slug,revision:record.revision,...values(),publish});
  if(slug===$('page-key').value){showPage(r);status(publish?'Page published':'Page draft saved')}
 });
 async function queue(action='inbox',extra={}){
  const folder=$('folder').value;
  const rows=await call(action,{folder,offset,...extra});
  if(folder!==$('folder').value)return;
  const box=$('messages');box.replaceChildren();
  if(!rows.length)box.append(el('p','No messages in this view.'));
  $('inbox-prev').disabled=!offset;$('inbox-next').disabled=rows.length<=25;
  for(const {id,document:d,created_at,resolved} of rows.slice(0,25)){
   const card=el('details','');card.className='card';
   card.append(el('summary',d.topic+' · '+d.subject),el('p',new Date(created_at).toLocaleString('en-IN')+' · '+d.name+' · '+d.email),el('p',d.message));
   if(d.url)card.append(link('Related link · '+new URL(d.url).hostname,d.url),el('br',''));
   const actions=el('div','');actions.className='controls';
   try{
    const prepared=enquiryReply(id,d);
    // Never relabel a mailto link as the branded reply when Zoho is unavailable.
    const hint=el('p','Zoho saves the Kynetra design in Drafts. Open the matching subject and replace [Write your response here].');
    hint.role='status';
    const rich=button('Branded reply in Zoho',async()=>{
     if(rich.disabled)return;
     rich.disabled=true;
     rich.textContent='Creating draft…';
     hint.textContent='Saving your unsent HTML reply in Zoho…';
     let tab;
     try{tab=window.open('about:blank','_blank');if(tab)tab.opener=null}catch{tab=null}
     try{
      const result=await call('createZohoDraft',{id});
      if(!result.created||result.url!==zohoDrafts)throw Error('Zoho did not confirm the draft.');
     }catch(e){
      try{tab?.close()}catch{}
      rich.disabled=false;
      rich.textContent='Branded reply in Zoho';
      hint.textContent=(e.message||'Zoho did not confirm the draft.')+' Check Zoho Drafts before retrying.';
      hint.append(' ',link('Open Zoho Drafts',zohoDrafts));
      status(hint.textContent);
      return;
     }
     rich.textContent='Branded draft saved';
     hint.textContent='Open the newest matching subject in Zoho Drafts and replace [Write your response here].';
     hint.append(' ',link('Open Zoho Drafts',zohoDrafts));
     status('Branded unsent draft saved in Zoho. Nothing has been sent.');
     try{tab?.location.replace(zohoDrafts)}catch{} // The link remains available if the popup was blocked or closed.
    });
    rich.className='primary';
    const other=el('details','');
    other.append(el('summary','Other reply options'),link('Desktop reply (plain text only)',prepared.mailto));
    actions.append(rich,other);
    card.append(hint);
   }catch{actions.append(el('span','Invalid original recipient; reply unavailable.'));}
   actions.append(button(resolved?'Reopen':'Resolve',()=>queue('resolve',{id,resolved:!resolved})),button('Delete',()=>{if(confirm('Delete this enquiry permanently?'))return queue('removeEnquiry',{id})}));
   card.append(actions);box.append(card);
  }
 }
 async function inbox(){offset=0;await queue()}
 $('folder').onchange=guard(inbox);$('inbox-refresh').onclick=guard(inbox);
 $('inbox-prev').onclick=guard(()=>{offset=Math.max(0,offset-25);return queue()});
 $('inbox-next').onclick=guard(()=>{offset+=25;return queue()});
 async function seo(){
  const {records,pages,duplicate}=await call('seo');
  const issues=records.filter(n=>n.issues.length);
  $('seo-summary').replaceChildren(...[['Sitemap URLs',pages],['Public notices',records.length],['Duplicate titles',duplicate.title],['Duplicate descriptions',duplicate.description],['Review',issues.length]].map(([name,v])=>{const node=el('div','');node.className='metric';node.append(el('strong',v),name);return node}));
  const box=$('seo-issues');box.replaceChildren();
  for(const n of issues){const p=el('p','');p.append(link(n.title,n.path),' · '+n.issues.join(', '));box.append(p)}
  if(!issues.length)box.textContent='No issues in the current notice checks.';
  const area=$('seo-views');area.replaceChildren();
  const sorted=records.filter(n=>n.views).sort((a,b)=>b.views-a.views);
  if(!sorted.length)area.textContent='No notice views recorded. Check aggregate counting in Website designer.';
  for(const n of sorted.slice(0,8)){const p=el('p','');p.append(link(n.title,n.path),' · '+n.views);area.append(p)}
  for(const [label,labels] of [['By subject',n=>n.subjects||[]],['By state',n=>n.region?[n.region]:[]]]){
   const sums=new Map();for(const n of sorted)for(const key of labels(n))sums.set(key,(sums.get(key)||0)+n.views);
   if(sums.size)area.append(el('h3',label),el('p',[...sums].sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' ('+v+')').join(' · ')));
  }
 }
 $('seo-refresh').onclick=guard(seo);
 const clear=()=>{$('search-file').value='';$('search-output').replaceChildren()};
 $('search-clear').onclick=clear;
 $('search-file').onchange=guard(async()=>{
  const file=$('search-file').files[0];clear();
  if(!file)return;
  if(file.size>4*1024*1024)throw Error('Choose an export under 4 MiB.');
  const r=searchData(await file.text()),panel=$('search-output');
  panel.append(el('h3',file.name+' · '+r.items.length+' rows'),el('p','Totals for exported rows only. Omitted queries and rounding can change the result.'));
  const totals=el('div','');totals.className='metrics';
  for(const [label,v] of [['Clicks',r.total],['Impressions',r.views],['CTR',r.ctr],['Weighted position',r.position]]){
   const node=el('div','');node.className='metric';node.append(el('strong',v),label);totals.append(node);
  }
  panel.append(totals,el('h3','Top rows by clicks'));
  for(const row of r.items.slice(0,10))panel.append(el('p',row.label+' · '+row.clicks+' clicks · '+row.impressions+' impressions · Position '+(row.position||'—')));
 });
 return {pages,inbox,seo};
}
