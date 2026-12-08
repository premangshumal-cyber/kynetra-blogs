import assert from 'node:assert/strict';
import {get} from '@vercel/blob';
import {digest,makeBackup,verifyBackup} from '../lib/backup.js';

if(process.env.VERCEL_ENV!=='production'||process.env.VERCEL_GIT_COMMIT_REF!=='main')throw Error('Production main required');
const domain='https://kynetra.in';
const file=await get('kynetra-v2/state.json',{access:'private',useCache:false});
assert.equal(file?.statusCode,200);
const marker=(await new Response(file.stream).json()).kynetraCutover;
assert.match(marker,/^[a-f0-9]{64}$/);
const recovery=await get('kynetra-recovery/legacy/'+marker+'.json',{access:'private',useCache:false});
const bytes=Buffer.from(await new Response(recovery.stream).arrayBuffer());
assert.equal(digest(bytes),marker);
const baseline=verifyBackup(makeBackup(JSON.parse(bytes)));
const init={redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)};
const list=await fetch(domain+'/api/content',{...init,method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.KYNETRA_ADMIN_TOKEN},body:JSON.stringify({action:'list',summaries:true})});
assert.equal(list.status,200);
const state=await list.json();
assert.equal(state.storage,'postgres');
assert.ok(state.version>=baseline.version);
for(const item of baseline.articles)assert.ok(state.articles.some(a=>a.id===item.id),'Migrated ID missing');
const publicResponse=await fetch(domain+'/api/content',init);
assert.equal(publicResponse.status,200);const publicState=await publicResponse.json();
for(const article of baseline.articles.filter(a=>a.status==='published')){
 const migrated=publicState.articles.find(a=>a.id===article.id);assert.ok(migrated);
 const reader=await fetch(domain+'/article/'+encodeURIComponent(migrated.slug),init);
 assert.equal(reader.status,200);const html=await reader.text();
 if(migrated.html.includes('<table'))assert.ok(html.includes('<table'),'Published table missing from rendered page');
}
const studio=await fetch(domain+'/studio',init);assert.equal(studio.status,200);
console.log('Production Studio, administrator session boundary, PostgreSQL catalogue, published pages and private recovery object verified.');
