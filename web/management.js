const $=id=>document.getElementById(id);
const request=async(endpoint,body)=>{
 const r=await fetch('/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;
};
export function management({guard,status,button,download,enter}){
 let page,theme,report=[],users=[];
 const call=(action,extra={})=>request('management',{action,...extra});
 const design=()=>({accent:$('brand-colour').value,paper:$('paper-colour').value,width:+$('story-width').value,articleSize:+$('story-size').value,font:$('story-font').value,showContents:$('contents-enabled').checked,analytics:$('counts-enabled').checked,comments:$('comments-enabled').checked,sections:[...document.querySelectorAll('[name="home-section"]:checked')].map(x=>x.value)});
 function fill(d){$('brand-colour').value=d.accent;$('paper-colour').value=d.paper;$('story-width').value=d.width;$('story-size').value=d.articleSize;$('story-font').value=d.font;$('contents-enabled').checked=d.showContents;$('counts-enabled').checked=d.analytics;$('comments-enabled').checked=!!d.comments;for(const c of document.querySelectorAll('[name="home-section"]'))c.checked=d.sections.includes(c.value);preview()}
 function preview(){const d=design(),sample=$('theme-sample');Object.assign(sample.style,{backgroundColor:d.paper,color:d.accent,fontSize:d.articleSize+'px',maxWidth:d.width+'px',fontFamily:d.font==='serif'?'Georgia,serif':'system-ui'})}
 $('design-form').oninput=preview;
 async function loadTheme(){theme=await call('design');fill(theme.draft)}
 for(const [id,publish] of [['save-design',false],['publish-design',true]])$(id).onclick=guard(async()=>{if(!theme)throw Error('Load the current theme first.');theme=await call('saveDesign',{version:theme.version,design:design(),publish});fill(theme.draft);status(publish?'Website design published':'Design draft saved')});
 $('load-design').onclick=guard(loadTheme);$('design-history').onclick=guard(async()=>{const rows=await call('history');$('theme-history').replaceChildren(...rows.map(r=>button(new Date(r.saved_at).toLocaleString(),()=>{fill(r.document);status('Previous design loaded. Publish to apply.')})));if(!rows.length)$('theme-history').textContent='No earlier published themes.'});
 $('design-export').onclick=()=>download('kynetra-appearance.json',JSON.stringify(design(),null,2),'application/json');
 $('design-import').onchange=guard(async e=>{const data=JSON.parse(await e.target.files[0].text());if(!Array.isArray(data.sections)||!/^#[\da-f]{6}$/i.test(data.accent))throw Error('Invalid design file');fill(data);status('Review imported settings before saving')});
 const today=new Date();$('report-end').value=today.toISOString().slice(0,10);$('report-start').value=new Date(+today-29*86400000).toISOString().slice(0,10);
 $('report-load').onclick=guard(async()=>{
  report=await call('report',{start:$('report-start').value,end:$('report-end').value});
  const table=$('report-rows');table.replaceChildren();
  for(const item of report){const tr=document.createElement('tr');for(const key of ['day','kind','target','count']){const td=document.createElement('td');td.textContent=item[key];tr.append(td)}table.append(tr)}
  $('report-summary').textContent=report.length?report.reduce((s,r)=>s+(['view','notification'].includes(r.kind)?r.count:0),0)+' article and notification views in this period.':'No recorded activity for this period.';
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
 async function loadPage(){page=await call('page',{slug:$('page-key').value});$('page-title').value=page.draft.title;$('page-body').value=page.draft.body}
 $('page-key').onchange=guard(loadPage);$('load-page').onclick=guard(loadPage);
 for(const [id,publish]of [['save-page',false],['publish-page',true]])$(id).onclick=guard(async()=>{if(!page)throw Error('Load the page first.');page=await call('savePage',{slug:$('page-key').value,revision:page.revision,title:$('page-title').value,body:$('page-body').value,publish});status(publish?'Page published':'Page draft saved')});
 const queue=rows=>{const group=$('moderation');group.replaceChildren(...rows.map(c=>{const div=document.createElement('div'),p=document.createElement('p');p.textContent=c.display_name+' · '+c.slug+' — '+c.message;div.append(p,...['approved','rejected'].map(s=>button(s==='approved'?'Approve':'Reject',async()=>queue(await call('moderate',{id:c.id,status:s})))));return div}));if(!rows.length)group.textContent='No comments awaiting review.'};
 $('load-comments').onclick=guard(async()=>queue(await call('comments')));
 return {loadTheme};
}

