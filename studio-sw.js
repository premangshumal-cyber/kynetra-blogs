const VERSION='kynetra-studio-__BUILD__';
const PUBLIC_VERSION='kynetra-public-__BUILD__'+''/*RELEASE_SUFFIX*/;
const PUBLIC_SHELL=['/site.js','/style.css','/fonts/spectral.woff2','/fonts/work.woff2','/assets/theme.css','/assets/notice-detail.css','/assets/experience.css','/assets/theme.interaction.css','/assets/notice-detail.interaction.css','/brand.svg','/social-card.png','/site.webmanifest'];
// Cloudflare static releases inject their exact immutable public assets here.
const IMMUTABLE_PUBLIC_SHELL=[];
const PAGE_LIMIT=32,MAX_AGE=24*60*60*1000;
const publicRoute=path=>/^(?:\/|\/(?:notifications|archive|phd-admissions|research-projects|central-government-jobs|state-government-jobs|exams|admit-cards|merit-lists)(?:\/[^/]+)?\/?|\/(?:notice|notification)\/[^/]+\/?)$/.test(path);
const SHELL=['/studio','/studio-client.js','/studio-ui.css','/editor.css','/style.css','/brand.svg','/fonts/spectral.woff2','/fonts/work.woff2'];
const studioPath=path=>/^\/studio(?:\.html|\/)?$/.test(path);
async function prepareStudio(){
 const cache=await caches.open(VERSION);
 const present=await Promise.all(SHELL.map(path=>cache.match(path)));
 if(present.every(Boolean))return;
 await cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})));
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 // Preserve a previously installed Studio shell; ordinary readers need not download it.
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const keys=(await caches.keys()).filter(k=>k.startsWith('kynetra-studio-'));
 const hadStudio=(await Promise.all(keys.map(async k=>!!(await (await caches.open(k)).match('/studio'))))).some(Boolean);
 if(hadStudio||windows.some(c=>studioPath(new URL(c.url).pathname)))await prepareStudio();
 try{await (await caches.open(PUBLIC_VERSION)).addAll([...PUBLIC_SHELL,...IMMUTABLE_PUBLIC_SHELL])}catch{}
 await self.skipWaiting()
})()));
self.addEventListener('message',event=>{
 if(event.data?.type==='PREPARE_STUDIO'&&event.source?.url&&studioPath(new URL(event.source.url).pathname))event.waitUntil(prepareStudio().catch(()=>{}))
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith('kynetra-studio-')&&key!==VERSION)||(key.startsWith('kynetra-public-')&&key!==PUBLIC_VERSION))await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==location.origin)return;
 if(event.request.mode==='navigate'&&!u.search&&publicRoute(u.pathname)){
  event.respondWith(publicNavigation(event.request));return;
 }
 if(IMMUTABLE_PUBLIC_SHELL.includes(u.pathname)&&!u.search){
  event.respondWith((async()=>{const cache=await caches.open(PUBLIC_VERSION);const stored=await cache.match(event.request);if(stored)return stored;const result=await fetch(event.request);if(result.ok&&!result.redirected)try{await cache.put(event.request,result.clone())}catch{}return result})());return;
 }
 if(PUBLIC_SHELL.includes(u.pathname)&&!u.search){
  event.respondWith((async()=>{const cache=await caches.open(PUBLIC_VERSION);try{const response=await fetch(event.request);if(response.ok&&!response.redirected)try{await cache.put(event.request,response.clone())}catch{}return response}catch(error){const cached=(await cache.match(event.request))||(await (await caches.open(VERSION)).match(u.pathname));if(cached)return cached;throw error}})());return;
 }
 if(['/article-editor.js','/import-worker.js'].includes(u.pathname)){event.respondWith(caches.open(VERSION).then(async cache=>{const stored=await cache.match(u.pathname);if(stored)return stored;const result=await fetch(event.request);if(result.ok)await cache.put(u.pathname,result.clone());return result}));return}
 if(SHELL.includes(u.pathname)){event.respondWith(caches.open(VERSION).then(async c=>{const stored=await c.match(u.pathname);if(stored)return stored;const result=await fetch(event.request);if(result.ok&&!result.redirected)try{await c.put(u.pathname,result.clone())}catch{}return result}));return}
 if(u.pathname!=='/api/media'||!event.clientId)return;
 event.respondWith((async()=>{
  const client=await self.clients.get(event.clientId);
  if(client&&/^\/studio(?:\.html|\/)?$/.test(new URL(client.url).pathname)){
   const b=await new Promise(resolve=>{const open=indexedDB.open('kynetra-studio');open.onerror=()=>resolve(null);open.onsuccess=()=>{const db=open.result;if(!db.objectStoreNames.contains('media')){db.close();return resolve(null)}const r=db.transaction('media').objectStore('media').get(u.searchParams.get('id'));r.onsuccess=()=>{resolve(r.result);db.close()};r.onerror=()=>{resolve(null);db.close()}}});
   if(b)return new Response(b,{headers:{'Content-Type':b.type,'Cache-Control':'no-store'}});
  }return fetch(event.request);
 })());
});


async function publicNavigation(request){
 const cache=await caches.open(PUBLIC_VERSION);
 try{
  const response=await fetch(request);
  // A confirmed withdrawal invalidates the detail page, previous slugs and
  // any saved listing that could still advertise it. Retain unrelated notices.
  if((response.status===404||response.status===410)&&/^\/(notice|notification)\//.test(new URL(request.url).pathname)){
   try{
    const id=new URL(request.url).pathname.replace(/\/$/,'').slice(-36);
    for(const key of await cache.keys()){
     const path=new URL(key.url).pathname;
     if(publicRoute(path)&&(!/^\/(notice|notification)\//.test(path)||path.replace(/\/$/,'').endsWith(id)))await cache.delete(key);
    }
   }catch{ /* Cache errors must not replace the authoritative HTTP result. */ }
  }
  // Never cache errors, authenticated/private content or arbitrary APIs.
  if(response.ok&&!response.redirected&&response.headers.get('content-type')?.includes('text/html')&&/\bpublic\b/i.test(response.headers.get('cache-control')||'')&&!/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control')||'')){
   try{
    const html=await response.clone().text();
    if(html.includes('data-portal')&&html.includes('id="main"')&&!html.includes('id="enquiry"')){
     const headers=new Headers(response.headers);headers.delete('content-encoding');headers.delete('content-length');headers.set('x-kynetra-saved-at',String(Date.now()));
     await cache.put(request,new Response(html,{headers,status:200}));
     const keys=(await cache.keys()).filter(key=>publicRoute(new URL(key.url).pathname));
     for(const key of keys.slice(0,Math.max(0,keys.length-PAGE_LIMIT)))await cache.delete(key);
    }
   }catch{}
  }
  return response;
 }catch{
  const stored=await cache.match(request);
  if(stored&&Date.now()-Number(stored.headers.get('x-kynetra-saved-at'))<=MAX_AGE){
   const timestamp=new Date(Number(stored.headers.get('x-kynetra-saved-at'))).toISOString();
   const message='<aside role="status" style="padding:16px;background:#fff1cf;color:#542900;border-bottom:2px solid #8a4b00">Offline saved copy ('+timestamp+'). Deadlines and eligibility may have changed. Reconnect and check the official notice before applying.</aside>';
   const html=(await stored.text()).replace(/media="print" data-kynetra-deferred/g,'media="all" data-kynetra-deferred').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').replace(/(<body\b[^>]*>)/i,'$1'+message);
   const headers=new Headers(stored.headers);headers.delete('content-length');headers.set('cache-control','no-store');
   return new Response(html,{headers,status:200});
  }
  return new Response('<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kynetra offline</title><h1>You are offline</h1><p>Reconnect to load the latest official notices.</p><p><a href="/">Try the homepage again</a></p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 }
}
