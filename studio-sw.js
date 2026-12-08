const VERSION='kynetra-studio-__BUILD__';
const SHELL=['/studio','/studio-client.js','/studio-ui.css','/editor.css','/style.css','/brand.svg','/fonts/spectral.woff2','/fonts/work.woff2'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(VERSION);await cache.addAll(SHELL);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('kynetra-studio-')&&key!==VERSION)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==location.origin)return;
 if(['/article-editor.js','/import-worker.js'].includes(u.pathname)){event.respondWith(caches.open(VERSION).then(async cache=>{const stored=await cache.match(u.pathname);if(stored)return stored;const result=await fetch(event.request);if(result.ok)await cache.put(u.pathname,result.clone());return result}));return}
 if(SHELL.includes(u.pathname)){event.respondWith(caches.open(VERSION).then(async c=>(await c.match(u.pathname))||fetch(event.request)));return}
 if(u.pathname!=='/api/media'||!event.clientId)return;
 event.respondWith((async()=>{
  const client=await self.clients.get(event.clientId);
  if(client&&/^\/studio(?:\.html|\/)?$/.test(new URL(client.url).pathname)){
   const b=await new Promise(resolve=>{const open=indexedDB.open('kynetra-studio');open.onerror=()=>resolve(null);open.onsuccess=()=>{const db=open.result;if(!db.objectStoreNames.contains('media')){db.close();return resolve(null)}const r=db.transaction('media').objectStore('media').get(u.searchParams.get('id'));r.onsuccess=()=>{resolve(r.result);db.close()};r.onerror=()=>{resolve(null);db.close()}}});
   if(b)return new Response(b,{headers:{'Content-Type':b.type,'Cache-Control':'no-store'}});
  }return fetch(event.request);
 })());
});

