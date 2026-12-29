import {desk} from './desk.js';
const $=id=>document.getElementById(id);
const request=async(endpoint,body)=>{
 const r=await fetch('/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;
};
export function management({guard,status,button,download,enter}){
 let page,theme,report=[],users=[];
 const call=(action,extra={})=>request('management',{action,...extra});
 const design=()=>({brandTheme:chosen(),accent:$('brand-colour').value,paper:$('paper-colour').value,width:+$('story-width').value,articleSize:+$('story-size').value,font:$('story-font').value,showContents:$('contents-enabled').checked,analytics:$('counts-enabled').checked,comments:$('comments-enabled').checked,sections:[...document.querySelectorAll('[name="home-section"]:checked')].map(x=>x.value)});
 function fill(d){selectBrand(d.brandTheme);$('brand-colour').value=d.accent;$('paper-colour').value=d.paper;$('story-width').value=d.width;$('story-size').value=d.articleSize;$('story-font').value=d.font;$('contents-enabled').checked=d.showContents;$('counts-enabled').checked=d.analytics;$('comments-enabled').checked=!!d.comments;for(const c of document.querySelectorAll('[name="home-section"]'))c.checked=d.sections.includes(c.value);preview()}
 function preview(){showBrand();const d=design(),sample=$('theme-sample');Object.assign(sample.style,{backgroundColor:d.paper,color:d.accent,fontSize:d.articleSize+'px',maxWidth:d.width+'px',fontFamily:d.font==='serif'?'Georgia,serif':'system-ui'})}
 $('design-form').oninput=preview;
 const chosen=()=>document.querySelector('[name="brand-theme"]:checked').value;
 const label=v=>v==='red'?'Red & White':'Classic Blue & White';
 function selectBrand(v){document.querySelector('[name="brand-theme"][value="'+(v==='red'?'red':'blue')+'"]').checked=true}
 function showBrand(){
  $('brand-preview').dataset.palette=chosen();
  if(theme)$('brand-state').textContent='Live · '+label(theme.live.brandTheme)+'   /   Saved draft · '+label(theme.draft.brandTheme)+'   /   '+(chosen()===theme.draft.brandTheme?'Selection saved':'Unsaved selection');
 }
 let busy=false;
 async function operation(message,fn){
  if(busy)return;
  busy=true;
  const disabled=['brand-picker','save-design','publish-design','load-design','design-history','design-import'];
  for(const id of disabled)$(id).disabled=true;
  $('brand-feedback').textContent=message;
  try{
   const result=await fn();
   showBrand();status(result);$('brand-feedback').textContent=result;
  }catch(e){
   $('brand-feedback').textContent=e.message+' Use Load current design to refresh the saved version.';
   throw e;
  }finally{
   busy=false;
   for(const id of disabled)$(id).disabled=!theme&&id!=='load-design';
  }
 }
 function loadTheme(){return operation('Loading appearance…',async()=>{
  theme=await call('design');fill(theme.draft);return 'Loaded version '+theme.version;
 })}
 for(const [id,publish,brandOnly] of [['brand-save',false,true],['brand-publish',true,true],['save-design',false,false],['publish-design',true,false]]){
  $(id).onclick=guard(()=>operation(publish?'Publishing…':'Saving draft…',async()=>{
   if(!theme)throw Error('Load the current design first.');
   theme=await call('saveDesign',{version:theme.version,design:brandOnly?{brandTheme:chosen()}:design(),publish,brandOnly});
   if(!brandOnly)fill(theme.draft);
   return brandOnly?(publish?'Brand theme published':'Theme draft saved'):(publish?'Website design published':'Design draft saved');
  }));
 }
 $('brand-previous').onclick=guard(()=>operation('Loading history…',async()=>{
  const rows=await call('history');
  const previous=rows.find(r=>(r.document.brandTheme||'blue')!==theme.live.brandTheme);
  if(!previous)return 'No earlier different theme in recent history.';
  selectBrand(previous.document.brandTheme);
  return 'Previous theme loaded for preview. Publish theme to apply.';
 }));
 $('load-design').onclick=guard(loadTheme);$('design-history').onclick=guard(async()=>{const rows=await call('history');$('theme-history').replaceChildren(...rows.map(r=>button(new Date(r.saved_at).toLocaleString(),()=>{fill(r.document);status('Previous design loaded. Publish to apply.')})));if(!rows.length)$('theme-history').textContent='No earlier published themes.'});
 $('design-export').onclick=()=>download('kynetra-appearance.json',JSON.stringify(design(),null,2),'application/json');
 $('design-import').onchange=guard(async e=>{const data=JSON.parse(await e.target.files[0].text());if(!Array.isArray(data.sections)||!/^#[\da-f]{6}$/i.test(data.accent))throw Error('Invalid design file');fill(data);status('Review imported settings before saving')});
 const today=new Date();$('report-end').value=today.toISOString().slice(0,10);$('report-start').value=new Date(+today-29*86400000).toISOString().slice(0,10);
 $('report-load').onclick=guard(async()=>{
  const [rows,appearance]=await Promise.all([call('report',{start:$('report-start').value,end:$('report-end').value}),call('design')]);
  report=rows;
  const table=$('report-rows');table.replaceChildren();
  for(const item of report){const tr=document.createElement('tr');for(const key of ['day','kind','target','count']){const td=document.createElement('td');td.textContent=item[key];tr.append(td)}table.append(tr)}
  const count=report.reduce((s,r)=>s+(['view','notification'].includes(r.kind)?Number(r.count):0),0);
  const tracking=appearance.live.analytics?'currently enabled':'currently disabled';
  $('report-summary').textContent='Studio first-party counts (UTC dates); collection is '+tracking+'. '+(report.length?count+' recorded article and notification views.':'No Studio activity recorded in this period. This does not establish zero visitors.')+' Vercel Web Analytics is a separate source.';
 });
 $('report-export').onclick=()=>download('kynetra-activity.csv',['UTC date,Event,Record,Count',...report.map(r=>[r.day,r.kind,r.target,r.count].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','))].join('\n'),'text/csv');
 function showUsers(list){
  users=list;
  $('user-list').replaceChildren(...users.map(u=>{
   const div=document.createElement('div'),select=document.createElement('select');
   div.className='record controls';select.setAttribute('aria-label','Role for '+u.username);
   for(const role of ['author','editor','administrator'])select.add(new Option(role,role,false,u.role===role));
   const change=async(action,question)=>{
    if(confirm(question))showUsers(await request('accounts',{action,id:u.id,role:select.value}));
   };
   div.append(u.username,select,button('Save role',()=>change('role','Change the role for '+u.username+' and revoke their sessions?')),
    button(u.enabled?'Disable':'Enable',()=>change(u.enabled?'disable':'enable',(u.enabled?'Disable ':'Enable ')+u.username+'?')));
   return div;
  }));
 }
 $('load-users').onclick=guard(async()=>showUsers(await request('accounts',{action:'list'})));
 $('add-user').onsubmit=guard(async e=>{e.preventDefault();const list=await request('accounts',{action:'create',username:$('new-username').value,password:$('new-password').value,role:$('new-role').value});$('new-password').value='';await showUsers(list);status('Account created')});
 $('password-login').onsubmit=guard(async e=>{e.preventDefault();await request('accounts',{action:'login',username:$('username').value,password:$('password').value});$('password').value='';await enter(true);status('Signed in')});
 return {loadTheme,...desk({guard,status,button,call})};
}
