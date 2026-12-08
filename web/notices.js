import {kinds,regions,termKinds} from '../lib/academic.js';
import {originalFile,transfer} from './uploads.js';

const $=id=>document.getElementById(id);
const option=(value,label)=>new Option(label,value);
async function request(action,payload={}){
 const response=await fetch('/api/opportunities',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed.');return data;
}
function download(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function notices({guard,status,role}){
 let active={},terms=[],page=1,loading=false,items=[];
 const form=$('notice-form'),field=k=>form.elements.namedItem(k);
 const noticeStatus=s=>{$('notice-message').textContent=s;status(s)};
 field('kind').replaceChildren(...Object.entries(kinds).map(([v,n])=>option(v,n)));
 field('region').replaceChildren(option('','Across India'),...regions.map(r=>option(r,r)));
 const time=v=>v?new Date(new Date(v).getTime()+330*60000).toISOString().slice(0,16):'';
 function edit(n={}){
  active=n;form.reset();
  for(const k of ['title','description','source_url','opens','closes','region','extracted_text'])field(k).value=n[k]||'';
  field('kind').value=n.kind||'phd';field('state').value=n.state||'draft';field('publish_at').value=time(n.publish_at);
  const selected=new Set((n.terms||[]).map(t=>t.id));for(const o of field('terms').options)o.selected=selected.has(Number(o.value));
  $('notice-pdf-name').textContent=n.pdf?'Official PDF attached':'';
  $('notice-delete').hidden=!n.id||role()!=='administrator';
  field('state').disabled=role()==='author';form.hidden=false;
 }
 function capture(){
  const data=Object.fromEntries(new FormData(form));
  return {id:active.id,revision:active.revision||0,title:data.title,description:data.description,kind:data.kind,region:data.region,opens:data.opens,closes:data.closes,source_url:data.source_url,state:field('state').value,publish_at:data.publish_at?new Date(data.publish_at+':00+05:30').toISOString():null,terms:[...field('terms').selectedOptions].map(o=>Number(o.value)),pdf:active.pdf||'',extracted_text:data.extracted_text};
 }
 function termOptions(){
  field('terms').replaceChildren(...terms.map(t=>option(t.id,t.kind+' · '+t.name)));
  $('term-id').replaceChildren(option('','New term'),...terms.filter(t=>t.kind===$('term-kind').value).map(t=>option(t.id,t.name)));
 }
 async function refresh(){
  const result=await request('list',{q:$('notice-filter').value,page});
  items=result.items;
  $('notice-list').replaceChildren(...items.map(n=>{const b=document.createElement('button');b.className='record';b.textContent=n.title+' · '+n.status;b.onclick=guard(async()=>edit(await request('get',{id:n.id})));return b}));
  if(!items.length)$('notice-list').textContent='No matching notifications.';
  $('notice-prev').disabled=page<=1;$('notice-next').disabled=!result.more;
 }
 async function open(){terms=await request('terms');termOptions();form.hidden=true;$('taxonomy-tools').hidden=role()==='author';await refresh()}
 $('notice-new').onclick=()=>edit();$('notice-find').onclick=guard(async()=>{page=1;await refresh()});
 $('notice-prev').onclick=guard(async()=>{page--;await refresh()});$('notice-next').onclick=guard(async()=>{page++;await refresh()});
 form.onsubmit=guard(async ev=>{ev.preventDefault();if(loading)return;const data=capture(),saved=await request('save',{notice:data});edit(await request('get',{id:saved.id}));await refresh();noticeStatus('Notification saved.')});
 $('notice-delete').onclick=guard(async()=>{if(confirm('Move this notification out of public listings and into deleted records?')){await request('save',{notice:{...capture(),state:'deleted'}});form.hidden=true;await refresh();noticeStatus('Notification deleted.')}});
 field('file').onchange=guard(async()=>{
  const file=field('file').files[0];if(!file)return;
  loading=true;const inputs=[...document.querySelectorAll('#notice-form button,#notice-new,#notice-list button')];inputs.forEach(x=>x.disabled=true);
  try{
   noticeStatus('Checking PDF…');const ref=await originalFile(file,'pdf'),id=ref.slice(14);
   await transfer(id,file.slice(0,file.size,'application/pdf'),undefined,n=>noticeStatus('Uploading PDF · '+Math.round(100*n/file.size)+'%'));
   active={...active,pdf:id};$('notice-pdf-name').textContent=file.name;field('extracted_text').value='';
   try{const {extractPdf}=await import('/pdf-extract.js');const result=await extractPdf(file,noticeStatus);field('extracted_text').value=result.text;noticeStatus(result.message)}
   catch{noticeStatus('PDF attached. Text extraction was unavailable. Enter the description manually.')}
  }finally{loading=false;inputs.forEach(x=>x.disabled=false)}
 });
 $('notice-bulk').onchange=guard(async ev=>{
  const file=ev.target.files[0];if(!file)return;ev.target.value='';
  if(file.size>3*1024*1024)throw Error('Choose a JSON batch up to 3 MiB.');
  const items=JSON.parse(await file.text());if(!Array.isArray(items))throw Error('Expected an array of notifications.');
  if(!confirm('Save '+items.length+' notifications using their supplied publication states?'))return;
  const {saved}=await request('bulk',{items});await refresh();noticeStatus(saved.length+' notifications saved.');
 });
 $('notice-export').onclick=guard(async()=>{const full=[];for(const n of items)full.push(await request('get',{id:n.id}));download(full,'kynetra-notifications.json')});
 $('notice-template').onclick=()=>download([{kind:'phd',title:'',description:'',region:'',state:'draft',source_url:'',opens:null,closes:null,terms:[]}],'kynetra-notification-template.json');
 $('term-kind').replaceChildren(...termKinds.map(k=>option(k,k)));$('term-kind').onchange=()=>{termOptions();$('term-name').value=''};
 $('term-id').onchange=()=>{$('term-name').value=terms.find(t=>t.id===Number($('term-id').value))?.name||''};
 for(const [id,remove] of [['term-save',false],['term-delete',true]])$(id).onclick=guard(async()=>{
  const key=Number($('term-id').value)||null;if(remove&&(!key||!confirm('Remove this unused term?')))return;
  const selected=[...field('terms').selectedOptions].map(o=>o.value);
  terms=await request('term',{kind:$('term-kind').value,id:key,name:$('term-name').value,remove});termOptions();for(const o of field('terms').options)o.selected=selected.includes(o.value);$('term-name').value='';noticeStatus('Taxonomy updated.');
 });
 async function backups(){
  const all=await request('backups');$('db-snapshots').replaceChildren(option('','Choose a backup'),...all.map(b=>option(b.name,b.name.split('_')[0]+' · '+Math.ceil(b.size/1024)+' KB')));
 }
 $('db-backup').onclick=guard(async()=>{await request('backup');await backups();status('Private database backup created.')});
 $('db-list').onclick=guard(backups);
 $('db-restore').onclick=guard(async()=>{const name=$('db-snapshots').value;if(name&&confirm('Replace the current publishing database with this snapshot and revoke named sessions? A pre-restore snapshot will be retained.')){await request('restore',{name,confirm:name});location.reload()}});
 $('core-monitor').onclick=guard(async()=>{const s=await request('monitor');$('core-health').textContent='Database responded in '+s.query_ms+' ms · '+s.notifications+' notifications · '+s.scheduled+' scheduled · '+s.articles+' articles · '+new Date(s.checked_at).toLocaleString()});
 return {open};
}
