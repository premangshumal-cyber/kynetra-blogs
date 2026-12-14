import {notices} from './web/notices.js';
import {management} from './web/management.js';
import {getLocal,setLocal,localKeys,removeLocal} from './web/local.js';
import {originalFile,transfer} from './web/uploads.js';
let transferController=null;
const $=id=>document.getElementById(id);
const fields=['title','slug','category','author','summary','coverAlt','seoTitle','seoDescription'];
const views=['pages','inbox','seo','notifications','subjects','dashboard','library','local','media','ads','backup','settings','editor','designer','analytics','users'];
const placements=['header','navigation','feed','inline','sidebar','footer','mobile'];
const status=text=>$('status').textContent=text;
const guard=fn=>async(...args)=>{
 const control=args[0]?.currentTarget;
 const button=control?.tagName==='BUTTON'?control:null;
 if(button?.getAttribute('aria-busy')==='true')return;
 button?.setAttribute('aria-busy','true');
 try{return await fn(...args)}
 catch(e){status(e.message||'Unable to complete this operation.')}
 finally{button?.removeAttribute('aria-busy')}
};
const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=guard(fn);return b};
const row=(title,detail,fn)=>{const b=button(title,fn);b.className='record';const small=document.createElement('small');small.textContent=detail;b.append(small);return b};
const localTime=iso=>iso?new Date(Date.parse(iso)-new Date(iso).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
let state={version:0,articles:[],ads:[]},connected=false,current=null,ad=null,worker=null,dirty=false,timer,tab='Home',busy=false,preview=false;
const tabs=new Map();
const noticeDesk=notices({guard,status,role:()=>state.role,navigate:show});
let ed,mathHTML,opening;
async function loadEditor(){
 if(ed)return;
 const module=await import('/article-editor.js');
 ed??=module.editor($('editor'),changed,guard(async files=>{for(const f of files)await insertImage(f)}));mathHTML=module.mathHTML;
}
async function api(action,extra={},token){
 const r=await fetch('/api/content',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...extra})});
 let data;try{data=await r.json()}catch{throw Error('Server response unavailable (HTTP '+r.status+'). Your edit remains on this device.')}
 if(!r.ok)throw Object.assign(Error(data.error||'Request failed'),{status:r.status});return data;
}
function theme(value){document.documentElement.dataset.theme=value;localStorage.setItem('kynetra-theme',value);$('appearance').textContent=value==='dark'||(value==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'Light mode':'Dark mode'}
theme(localStorage.getItem('kynetra-theme')||'system');
$('appearance').onclick=()=>theme(document.documentElement.dataset.theme==='dark'||(document.documentElement.dataset.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'light':'dark');
function network(){ $('network').textContent=navigator.onLine?(connected?'Connected':'Local workspace'):'Offline'}
addEventListener('online',network);addEventListener('offline',network);network();
function dateValue(){const v=$('scheduledAt').value;return v?new Date(v).toISOString():null}
function capture(){return {...current,...Object.fromEntries(fields.map(k=>[k,$(k).value])),html:ed.html(),tags:$('tags').value.split(',').map(t=>t.trim()).filter(Boolean),featured:$('featured').checked,scheduledAt:dateValue()}}
async function persist(){clearTimeout(timer);if(!current||!dirty)return;const doc=capture();await setLocal('drafts',doc.key,doc);if(current?.key===doc.key){tabs.set(doc.key,doc);drawTabs()}}
function changed(){if(!current)return;dirty=true;clearTimeout(timer);timer=setTimeout(guard(persist),350);$('word-count').textContent=(ed.text().trim().match(/\S+/gu)||[]).length+' words'}
for(const k of [...fields,'tags','featured','scheduledAt'])$(k).addEventListener('input',changed);
addEventListener('pagehide',()=>{void persist()});
function drawTabs(){const group=$('tabs');group.replaceChildren();for(const [key,a]of tabs){const b=button(a.title||'Untitled',()=>loadDraft(key));b.setAttribute('aria-current',String(key===current?.key));group.append(b)}}
async function fill(a){
 await loadEditor();
 current={...a,key:a.key||a.id||crypto.randomUUID(),base:a.base??a.updatedAt??null};
 fields.forEach(k=>$(k).value=a[k]||'');$('tags').value=(a.tags||[]).join(', ');$('featured').checked=!!a.featured;$('scheduledAt').value=localTime(a.scheduledAt);
 ed.set(a.html||'');dirty=false;tabs.set(current.key,current);drawTabs();$('word-count').textContent=(ed.text().trim().match(/\S+/gu)||[]).length+' words';$('import-report').textContent=(a.importWarnings||[]).join(' ');$('revision-list').replaceChildren();$('purge').hidden=a.status!=='trash'||state.role==='author';togglePreview(false);show('editor');
}
async function loadDraft(key){await persist();const a=await getLocal('drafts',key)||tabs.get(key);if(a)await fill(a)}
async function openArticle(a){await persist();const local=await getLocal('drafts',a.id);if(local){await fill(local);status('Opened local edits.');return}await fill(a.html!==undefined?a:await api('getArticle',{id:a.id}))}
async function fresh(){await persist();await fill({title:'',status:'draft'});status('New local article')}
async function listLocal(){
 const group=$('local-list');group.replaceChildren();
 for(const key of await localKeys('drafts')){const a=await getLocal('drafts',key);group.append(row(a.title||'Untitled','On this device',()=>loadDraft(key)))}
 for(const id of await localKeys('jobs')){const job=await getLocal('jobs',id);group.append(row(job.file.name,'Restart interrupted import',async()=>{await loadDraft(job.key);if(current?.key!==job.key)await fresh();await importWord(job.file,id)}))}
 if(!group.children.length)group.textContent='No local drafts.';
}
function render(){
 document.querySelector('[data-page="notifications"]').hidden=!connected||state.storage!=='postgres';
 document.querySelector('[data-page="subjects"]').hidden=!connected||state.storage!=='postgres';
 for(const name of ['designer','analytics','users','pages','inbox','seo'])document.querySelector('[data-page="'+name+'"]').hidden=state.storage!=='postgres'||state.role!=='administrator';
 for(const name of ['ads','backup'])document.querySelector('[data-page="'+name+'"]').hidden=!connected||(state.role&&state.role!=='administrator');
 $('versions').hidden=state.storage!=='postgres'||state.role==='author';
 for(const id of ['publish','archive','delete','schedule'])$(id).hidden=state.role==='author';

 const rows=(group,items,open)=>{group.replaceChildren(...items.map(a=>row(a.title,a.status||a.slot,()=>open(a))));if(!items.length)group.textContent='No records.'};
 rows($('articles'),state.articles.filter(a=>(!$('state').value||a.status===$('state').value)&&(a.title+' '+a.category).toLowerCase().includes($('filter').value.toLowerCase())),openArticle);
 rows($('ads'),state.ads,openAd);
}
async function mediaLibrary(){
 const group=$('media-list');group.replaceChildren();
 for(const id of await localKeys('media')){if(/\.(pdf|docx)$/.test(id))continue;const b=button('Insert image',async()=>{if(!current)await fresh();ed.insertImage('/api/media?id='+id,'');show('editor')});b.className='media-tile';const img=new Image();img.src='/api/media?id='+id;img.alt='';b.prepend(img);group.append(b)}
 if(!group.children.length)group.textContent='No local images.';
}
function show(view,opts={}){
 if(!views.includes(view))return;
 document.querySelectorAll('[data-view]').forEach(s=>s.hidden=s.dataset.view!==view);
 document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-current',b.dataset.page===view?'page':'false'));
 if(view==='notifications'&&connected)guard(()=>noticeDesk.open(opts))();
 if(view==='subjects'&&connected)guard(noticeDesk.subjects)();
 if(view==='dashboard'&&connected&&state.storage==='postgres')guard(noticeDesk.overview)();
 if(['pages','inbox','seo'].includes(view)&&connected)guard(modules[view])();
 if(view==='designer'&&connected)guard(modules.loadTheme)();
 if(view==='local')guard(listLocal)();if(view==='media')guard(mediaLibrary)();
}
function navigateSection(view){
 const target=document.querySelector('[data-page="'+view+'"]');
 if(!target||target.hidden||!views.includes(view))return;
 show(view);
}
for(const b of document.querySelectorAll('[data-page]'))b.onclick=guard(async()=>{
 await persist();
 if(history.state?.studio!==b.dataset.page)history.pushState({studio:b.dataset.page},'');
 navigateSection(b.dataset.page);
});
addEventListener('popstate',guard(async event=>{
 if(!connected||desk.hidden||$('workspace').hidden||!views.includes(event.state?.studio))return;
 await persist();navigateSection(event.state.studio);
}));
const desk=document.querySelector('#workspace .desk');
const authMessage=$('auth-message'),starting=$('starting'),retry=$('retry-dashboard');
let generation=0,signing=false;
function message(value){
 authMessage.textContent=value;
 authMessage.hidden=!value;
}
function ready(data){
 connected=!!data;
 if(data){state=data;noticeDesk.identify(data.draftOwner)}
 render();network();
 starting.hidden=true;desk.hidden=false;
 $('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;
 history.replaceState({studio:data?'dashboard':'local'},'');
 show(data?'dashboard':'local');
}
const summaries=()=>api('list',{summaries:true});
async function dashboard(){
 const attempt=++generation;
 connected=true;
 $('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;
 desk.hidden=true;starting.hidden=false;retry.hidden=true;
 const heading=starting.querySelector('h2');
 heading.textContent='Signed in. Loading dashboard…';
 try{
  const data=await summaries();
  if(attempt!==generation)return;
  ready(data);status('Signed in');
 }catch(error){
  if(attempt!==generation)return;
  if(error.status===401){
   connected=false;$('workspace').hidden=true;$('logout').hidden=true;$('login').hidden=false;
   message('Session unavailable. Check cookies and sign in again.');
   return;
  }
  heading.textContent='Dashboard unavailable. Check your connection and retry.';
  retry.hidden=false;retry.focus();
 }
}
retry.onclick=dashboard;
function signIn(authenticate){
 return async event=>{
  event.preventDefault();
  if(signing||$('login').hidden)return;
  signing=true;generation++;
  const form=event.currentTarget,submit=form.querySelector('button'),label=submit.textContent;
  const controls=[...$('login').querySelectorAll('input,button')];
  controls.forEach(el=>el.disabled=true);
  submit.textContent='Signing in…';form.setAttribute('aria-busy','true');
  message('Signing in…');
  try{
   await authenticate();
   $('token').value=$('password').value='';
   message('');
   await dashboard();
  }catch(error){
   message(error.status===429?'Too many attempts. Try again in ten minutes.':[401,403].includes(error.status)?'Sign-in failed. Check your credentials and try again.':'Unable to sign in. Check your connection and try again.');
  }finally{
   signing=false;controls.forEach(el=>el.disabled=false);
   submit.textContent=label;form.removeAttribute('aria-busy');
  }
 };
}
$('sign-in').onsubmit=signIn(()=>api('login',{},$('token').value));
$('offline').onclick=guard(()=>{generation++;ready(null)});
$('logout').onclick=guard(async()=>{
 const lock=$('logout');if(lock.disabled)return;
 lock.disabled=true;lock.textContent='Locking…';generation++;
 try{if(!noticeDesk.canLock())throw Error('Wait for the current operation or save your draft before locking.');await persist();await modules.inbox.flush();if(connected)await api('logout');connected=false;noticeDesk.locked();location.reload()}
 catch(error){lock.disabled=false;lock.textContent='Retry lock';throw error}
});
$('reload').onclick=guard(async()=>{state=await api('list',{summaries:true});connected=true;render();network();status('Library refreshed')});
$('new').onclick=guard(async()=>{if(!connected||state.storage!=='postgres')throw Error('Sign in to the publishing database to create a notification.');await persist();show('notifications',{newNotice:true})});$('filter').oninput=render;$('state').onchange=render;
async function registerAsset(file){
 const header=new Uint8Array(await file.slice(0,12).arrayBuffer()),sig=String.fromCharCode(...header);
 const ext=header[0]===137&&header[1]===80&&header[2]===78&&header[3]===71?'png':header[0]===255&&header[1]===216&&header[2]===255?'jpg':/^GIF8[79]a/.test(sig)?'gif':sig.startsWith('RIFF')&&sig.endsWith('WEBP')?'webp':'';
 if(!ext||file.size>64*1024*1024)throw Error('Choose a PNG, JPEG, WebP or GIF image up to 64 MiB.');
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),id=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')+'.'+ext;
 await setLocal('media',id,file.slice(0,file.size,'image/'+(ext==='jpg'?'jpeg':ext)));return '/api/media?id='+id;
}
async function insertImage(f){if(f)ed.insertImage(await registerAsset(f),'')}
$('image').onchange=guard(async e=>{await insertImage(e.target.files[0]);e.target.value=''});
async function uploadMedia(html){
 const ids=[...new Set([...html.matchAll(/\/api\/media\?id=([a-f0-9]{64}\.(?:png|jpg|gif|webp|pdf|docx))/g)].map(m=>m[1]))];
 let position=0;
 for(const id of ids){
  position++;const blob=await getLocal('media',id);if(!blob)continue;
  const started=performance.now(),controller=transferController||new AbortController();
  await transfer(id,blob,controller.signal,loaded=>{
   const speed=loaded/Math.max(.1,(performance.now()-started)/1000);
   status('Asset '+position+'/'+ids.length+' · '+Math.round(loaded/blob.size*100)+'% · '+(speed/1048576).toFixed(1)+' MiB/s · '+Math.ceil((blob.size-loaded)/speed||0)+' s left');
  });
 }
}
async function importWord(file,jobId=crypto.randomUUID()){
 await opening;
 if(!current)await fresh();
 if(!file||!file.name.toLowerCase().endsWith('.docx')||file.size>200*1024*1024)throw Error('Choose a DOCX up to 200 MiB.');
 if(worker)throw Error('Finish or cancel the current import first.');
 if(ed.text().trim()&&!confirm('Replace this article body with the imported document?'))return;
 dirty=true;await persist();const key=current.key;
 await setLocal('jobs',jobId,{file,key});$('cancel').hidden=false;status('Inspecting Word document…');
 worker=new Worker('/import-worker.js',{type:'module'});
 const result=await new Promise((resolve,reject)=>{
  const finish=()=>{worker?.terminate();worker=null;$('cancel').hidden=true};
  $('cancel').onclick=async()=>{finish();await removeLocal('jobs',jobId);reject(Error('Import cancelled.'))};
  worker.onmessage=e=>{const m=e.data;if(m.progress)status(m.progress.stage+' '+m.progress.done+'/'+m.progress.total);else{finish();m.error?reject(Error(m.error)):resolve(m.result)}};
  worker.onerror=()=>{finish();reject(Error('Import interrupted. Restart it from Local drafts.'))};worker.postMessage(file);
 });
 if(current?.key!==key){await persist();await loadDraft(key)}
 ed.set(result.html);if(!$('title').value)$('title').value=(ed.view.dom.querySelector('h1,h2,p')?.textContent||file.name.replace(/\.docx$/i,'')).trim().slice(0,200);
 if($('keep-original').checked)current.sourceDocx=await originalFile(file,'docx');
 current.importWarnings=result.warnings;$('import-report').textContent=result.images+' embedded images. '+result.warnings.join(' ');changed();await persist();await removeLocal('jobs',jobId);status('Import ready. Review the draft before publishing.');
}
$('word').onchange=guard(async e=>{const f=e.target.files[0];e.target.value='';await importWord(f)});
$('pause-upload').onclick=()=>{transferController?.abort(Error('Transfer paused. Save again to resume from acknowledged parts.'))};
$('cover-file').onchange=guard(async e=>{current.cover=await registerAsset(e.target.files[0]);changed();await persist();status('Cover image selected.')});
$('pdf-file').onchange=guard(async e=>{current.originalPdf=await originalFile(e.target.files[0],'pdf');changed();await persist();status('Original-layout PDF attached. Save the article to transfer it.')});
async function save(target){
 if(busy||worker)throw Error('Wait for the current operation to finish.');
 status('Checking article…');let doc=capture();if(!doc.title.trim())throw Error('Enter an article title.');if(!doc.html.replace(/<[^>]*>/g,'').trim()&&!doc.html.includes('<img'))throw Error('Enter an article body.');
 dirty=true;await persist();if(!connected||!navigator.onLine){status('Draft saved on this device. Sign in to publish.');return}
 busy=true;$('workspace').inert=true;status('Saving article…');
 try{
  const latest=await api('list',{summaries:true});
  if(doc.id&&latest.articles.find(x=>x.id===doc.id)?.updatedAt!==doc.base)throw Error('The cloud article changed. Your edits are safe in Local drafts. Duplicate this version to keep both.');
  transferController=new AbortController();$('pause-upload').hidden=false;
  await uploadMedia([doc.html,doc.cover,doc.originalPdf,doc.sourceDocx].join(' '));const saved=await api('saveArticle',{article:{...doc,status:target},version:latest.version});
  state=saved;const result=await api('getArticle',{id:saved.savedId});await removeLocal('drafts',doc.key);tabs.delete(doc.key);await fill(result);render();status(target==='published'?'Article published.':'Article saved · '+target);
 }finally{transferController=null;$('pause-upload').hidden=true;busy=false;$('workspace').inert=false}
}
for(const [id,mode]of [['draft','draft'],['publish','published'],['schedule','scheduled'],['archive','archived']])$(id).onclick=guard(()=>save(mode));
$('duplicate').onclick=guard(async()=>{const a=capture();await persist();await fill({...a,id:'',key:crypto.randomUUID(),base:null,updatedAt:null,slug:'',title:a.title+' (copy)',status:'draft'});changed();await persist()});
$('delete').onclick=guard(async()=>{if(current.id&&confirm('Move this article to Trash?')){state=await api('deleteArticle',{id:current.id,version:state.version});await removeLocal('drafts',current.key);tabs.delete(current.key);current=null;dirty=false;drawTabs();render();show('library')}});
$('purge').onclick=guard(async()=>{if(current?.status==='trash'&&confirm('Permanently delete this article and its saved database revisions?')){state=await api('purgeArticle',{id:current.id,version:state.version});await removeLocal('drafts',current.key);tabs.delete(current.key);current=null;dirty=false;drawTabs();render();show('library')}});
$('versions').onclick=guard(async()=>{if(state.storage!=='postgres')throw Error('Revision history requires PostgreSQL.');const list=await api('revisions',{id:current.id});$('revision-list').replaceChildren(...list.map(r=>row(r.title,r.saved_at,async()=>{if(confirm('Restore this revision as a draft?')){state=await api('restoreRevision',{id:current.id,revision:r.revision,version:state.version});await fill(await api('getArticle',{id:current.id}));render()}})));if(!list.length)$('revision-list').textContent='No earlier revisions.'});
function togglePreview(value){preview=value;$('editor').hidden=value;$('preview-body').hidden=!value;if(value){$('preview-body').innerHTML=ed.html();for(const span of $('preview-body').querySelectorAll('[data-equation]'))span.innerHTML=mathHTML(span.dataset.equation)}$('preview').textContent=value?'Resume editing':'Preview'}
$('preview').onclick=()=>togglePreview(!preview);
const download=(name,text,type)=>{const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([text],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('export').onclick=()=>download('kynetra-article.html',ed.html(),'text/html');
const format=(name,value)=>()=>{if(!ed.command(name,value))status('Place the cursor in a suitable paragraph or table cell.')};
const ribbons={
 Home:[['Font',()=>{const font=prompt('Font family');if(font&&/^[a-zA-Z ]{1,45}$/.test(font))ed.command('appearance',{style:'font-family:'+font})}],['Size',()=>{const n=Number(prompt('Size in points'));if(n>=6&&n<=96)ed.command('appearance',{style:'font-size:'+n+'pt'})}],['Colour',()=>{const colour=prompt('Text colour (#RRGGBB)');if(/^#[a-f0-9]{6}$/i.test(colour))ed.command('appearance',{style:'color:'+colour})}],['Highlight',()=>ed.command('appearance',{style:'background-color:#fff099'})],['Bold',format('strong')],['Italic',format('em')],['Underline',format('underline')],['Strike',format('strike')],['Paragraph',format('heading',0)],...[1,2,3,4,5,6].map(n=>['H'+n,format('heading',n)]),['Bullets',format('list','bullet_list')],['Numbering',format('list','ordered_list')],['Clear',format('clear')],['Undo',format('undo')],['Redo',format('redo')]],
 Insert:[['Image',()=>$('image').click()],['Image description',()=>{const alt=prompt('Describe the selected image');if(alt!==null&&!ed.command('imageAttrs',{alt}))status('Select an image first.')}],['Image width',()=>{const width=Number(prompt('Image width in pixels'));if(width>=30&&width<=4000)ed.command('imageAttrs',{width:String(width),height:null})}],['Table',format('table')],['Link',()=>{const href=prompt('Link address');if(href&&/^(https?:\/\/|mailto:)/i.test(href))ed.command('link',{href})}],['Quote',format('quote')],['Code block',format('codeBlock')]],
 Layout:[...['left','center','right','justify'].map(k=>[k,format('align',k)]),...Object.entries({addRowAfter:'Add row',deleteRow:'Delete row',addColumnAfter:'Add column',deleteColumn:'Delete column',mergeCells:'Merge cells',splitCell:'Split cell',toggleHeaderRow:'Header row',deleteTable:'Delete table'}).map(([k,v])=>[v,format(k)])],
 References:[['Equation',()=>{const tex=prompt('Enter LaTeX');if(tex)ed.command('equation',tex)}],['Superscript',format('superscript')],['Subscript',format('subscript')]],
 Review:[['Find and replace',()=>{const find=prompt('Find text');if(!find)return;const replace=prompt('Replace all matches with');if(replace!==null&&!ed.command('replace',{find,replace}))status('No matching text.')}],['Read-only preview',()=>togglePreview(!preview)],['Revision history',()=>$('versions').click()]],
 View:[...['Desktop','Tablet','Mobile'].map((v,i)=>[v,()=>{$('writing').style.maxWidth=['100%','768px','390px'][i];togglePreview(true)}])],
 Publish:[['Save draft',()=>save('draft')],['Publish now',()=>save('published')],['Schedule',()=>save('scheduled')]]
};
function ribbon(){ $('ribbon-tabs').replaceChildren(...Object.keys(ribbons).map(k=>{const b=button(k,()=>{tab=k;ribbon()});b.setAttribute('aria-pressed',String(k===tab));return b}));$('tools').replaceChildren(...ribbons[tab].map(([label,fn])=>button(label,fn)))}
ribbon();
function openAd(a={}){ad={...a};$('ad-form').hidden=false;for(const k of ['title','url'])$('ad-'+k).value=a[k]||'';$('ad-slot').value=a.slot||'header';for(const k of ['start','end'])$('ad-'+k).value=localTime(a[k]);$('ad-enabled').checked=!!a.enabled;$('ad-preview').hidden=!a.image;if(a.image)$('ad-preview').src=a.image}
for(const s of placements)$('ad-slot').add(new Option(s,s));$('newad').onclick=()=>openAd();
$('ad-image').onchange=guard(async e=>{ad.image=await registerAsset(e.target.files[0]);$('ad-preview').hidden=false;$('ad-preview').src=ad.image});
$('ad-form').onsubmit=guard(async e=>{e.preventDefault();status('Saving campaign…');const data={...ad,enabled:$('ad-enabled').checked};for(const k of ['title','slot','url'])data[k]=$('ad-'+k).value;for(const k of ['start','end'])data[k]=$('ad-'+k).value?new Date($('ad-'+k).value).toISOString():'';await uploadMedia(ad.image||'');state=await api('saveAd',{ad:data,version:state.version});openAd(state.ads.find(i=>i.id===state.savedId));render();status('Campaign saved')});
$('deletead').onclick=guard(async()=>{if(ad.id&&confirm('Delete this campaign?')){state=await api('deleteAd',{id:ad.id,version:state.version});$('ad-form').hidden=true;render()}});
$('backup').onclick=guard(async()=>download('kynetra-content.backup.json',JSON.stringify(await api('backup')),'application/json'));
$('restore-file').onchange=guard(async e=>{const backup=JSON.parse(await e.target.files[0].text()),hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(backup.snapshot)));if(backup.format!=='kynetra-content/1'||Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==backup.sha256)throw Error('Backup checksum mismatch');$('recover-list').replaceChildren(...backup.snapshot.articles.map(a=>row(a.title,'Recover as local draft',async()=>{await persist();await fill({...a,html:(await api('sanitize',{html:a.html})).html,id:'',key:crypto.randomUUID(),base:null,slug:'',updatedAt:null,status:'draft'});changed();await persist()})));status('Verified '+backup.snapshot.articles.length+' articles and '+backup.snapshot.ads.length+' campaigns')});
for(const id of ['rail-width','scale']){
 const field=$(id);field.value=localStorage.getItem(id)||field.value;
 const apply=()=>{if(id==='scale')document.documentElement.style.fontSize=field.value;else document.documentElement.style.setProperty('--rail',field.value+'px');localStorage.setItem(id,field.value)};apply();field.oninput=apply;
}
const palette=()=>{const q=$('command-query').value.toLowerCase();$('command-results').replaceChildren(...[...document.querySelectorAll('[data-page]:not([hidden]),#new')].map(b=>[b.textContent.trim()||'New notification',b]).filter(([s])=>s.toLowerCase().includes(q)).map(([s,b])=>button(s,()=>{$('palette').close();if(['draft','publish','word'].includes(b.id)&&!current)return status('Open an article first.');b.click()})))};
$('commands').onclick=()=>{$('palette').showModal();palette();$('command-query').focus()};$('command-query').oninput=palette;
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('workspace').hidden){e.preventDefault();$('commands').click()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&current){e.preventDefault();guard(()=>save('draft'))()}});
const modules=management({guard,status,button,download,signIn});
if('serviceWorker'in navigator)navigator.serviceWorker.register('/studio-sw.js').then(()=>navigator.serviceWorker.ready).then(reg=>reg.active?.postMessage({type:'PREPARE_STUDIO'})).catch(()=>status('Offline application caching unavailable in this browser.'));
summaries().then(data=>{
 if(!generation)ready(data);
}).catch(error=>{
 if(!generation&&error.status!==401)message('Could not restore your session. Sign in to retry.');
});
