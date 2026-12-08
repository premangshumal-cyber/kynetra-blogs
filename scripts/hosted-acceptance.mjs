// A temporary preview-only build calls an independent, protected Kynetra preview.
// Only fixture records and objects created by this run are eligible for cleanup.
import {openAsBlob} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {put} from '@vercel/blob/client';
import {del} from '@vercel/blob';
import {convertDocx} from '../lib/docx.js';
import {verifyBackup} from '../lib/backup.js';
if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='ops/verify-v03-acceptance')throw Error('Isolated verification branch required.');
const entry=new URL(process.env.KYNETRA_SMOKE_SITE);
if(entry.protocol!=='https:'||!/^kynetra-blogs-[a-z0-9]+-premangshu\.vercel\.app$/.test(entry.hostname))throw Error('Unexpected staging host.');
const origin=entry.origin;
const jar=new Map();
async function request(path,body,admin=false){
 let url=new URL(path,origin);
 if(url.origin!==origin)throw Error('Unexpected destination');
 for(const [k,v] of entry.searchParams)url.searchParams.set(k,v);
 for(let hop=0;hop<4;hop++){
  const headers={origin,cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')};
  if(process.env.VERCEL_OIDC_TOKEN)headers['x-vercel-trusted-oidc-idp-token']=process.env.VERCEL_OIDC_TOKEN;
  if(admin)headers.authorization='Bearer '+process.env.KYNETRA_SMOKE_ADMIN;
  if(body)headers['content-type']='application/json';
  const r=await fetch(url,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'manual',signal:AbortSignal.timeout(60000)});
  for(const value of r.headers.getSetCookie()){const pair=value.split(';')[0],sep=pair.indexOf('=');if(sep>0&&/^_{1,2}vercel/.test(pair))jar.set(pair.slice(0,sep),pair.slice(sep+1))}
  if(![301,302,303,307,308].includes(r.status))return r;
  const next=new URL(r.headers.get('location'),url);if(next.origin!==origin)throw Error('Protected preview access refused.');url=next;
 }
 throw Error('Preview redirected repeatedly.');
}
async function json(path,body){const r=await request(path,body,true);if(!r.ok)throw Error('Preview '+(body?.action||path)+' returned HTTP '+r.status);return r.json()}
const api=(action,extra={})=>json('/api/content',{action,...extra});
const temp=await mkdtemp(join(tmpdir(),'kynetra-hosted-'));
const fixtureIds=new Set();
const assets=[],id=randomUUID(),campaign=randomUUID(),slug='acceptance-'+id;
let completed=false,isolated=false;
try{
 const front=await request('/');assert.equal(front.status,200);
 const stamp=await request('/api/content?previewCheck=1');
 assert.equal(stamp.status,200);assert.equal((await stamp.json()).branch,'ops/stage-v03-acceptance');
 const initial=await api('list');assert.equal(initial.storage,'postgres');if(initial.articles.length||initial.ads.length)throw Error('Acceptance preview must be empty.');
 isolated=true;
 const unauth=await request('/api/content',{action:'list'});assert.equal(unauth.status,401);
 console.log('Hosted acceptance passed sign-in boundary');
 execFileSync('python3',['scripts/fixtures.py',temp,'200'],{stdio:'ignore'});
 const file=await openAsBlob(join(temp,'field-200.docx'));
 const pending=new Set();
 let transferError;
 async function uploadAsset(assetId,blob){
  const auth=await json('/api/media',{id:assetId,size:blob.size});
  if(auth.exists)return;
  const expected='kynetra-preview/'+Buffer.from('ops/stage-v03-acceptance').toString('base64url')+'/media/'+assetId;
  if(auth.pathname!==expected)throw Error('Unexpected storage namespace.');
  await put(auth.pathname,blob,{access:'private',token:auth.token,contentType:blob.type,multipart:blob.size>8*1024*1024});
  assets.push(auth.pathname);
  assert.equal((await json('/api/media',{id:assetId,size:blob.size})).exists,true);
 }
 let doc;
 try{
  doc=await convertDocx(file,async(assetId,blob)=>{
   fixtureIds.add(assetId);
   if(pending.size>=4)await Promise.race(pending);
   if(transferError)throw transferError;
   const task=uploadAsset(assetId,blob).catch(error=>{transferError??=error}).finally(()=>pending.delete(task));
   pending.add(task);
   return '/api/media?id='+assetId;
  });
 }finally{await Promise.all(pending)}
 if(transferError)throw transferError;
 assert.equal(doc.images,100);
 console.log('Hosted acceptance extracted and transferred 100 image references from 209715200 bytes');
 let state=await api('saveArticle',{version:initial.version,article:{id,slug,title:'Kynetra staging acceptance',category:'QA',html:doc.html+'<p>Edited after conversion</p>',status:'draft'}});
 const first=doc.html.match(/src="(\/api\/media\?id=[^"]+)"/)[1];
 assert.equal((await request(first)).status,404);
 let record=await api('getArticle',{id});assert.match(record.html,/Edited after conversion/);
 state=await api('saveArticle',{version:state.version,article:{...record,status:'published'}});
 const published=await request('/article/'+slug);assert.equal(published.status,200);
 const html=await published.text();assert.match(html,/Edited after conversion/);assert.match(html,/<table/);assert.match(html,/বাংলা/);
 const image=await request(first);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');assert.ok((await image.arrayBuffer()).byteLength>1000000);
 state=await api('saveAd',{version:state.version,ad:{id:campaign,title:'Staging placement check',url:'https://example.org',slot:'after',enabled:true}});
 assert.match(await (await request('/article/'+slug)).text(),/Staging placement check/);
 state=await api('saveAd',{version:state.version,ad:{...state.ads.find(a=>a.id===campaign),enabled:false}});
 assert.doesNotMatch(await (await request('/article/'+slug)).text(),/Staging placement check/);
 state=await api('saveArticle',{version:state.version,article:{...record,status:'draft'}});
 assert.equal((await request('/article/'+slug)).status,404);
 state=await api('saveArticle',{version:state.version,article:{...record,status:'published'}});
 assert.equal(verifyBackup(await api('backup')).articles.find(a=>a.id===id).html,record.html);
 completed=true;console.log('Hosted acceptance passed draft, publication, article, image, campaign, withdrawal, republication and backup checks');
}catch(error){
 console.error('Hosted workflow failed:',error.message);throw error;
}finally{
 try{
  let state=isolated?await api('list'):{ads:[],articles:[]};
  if(state.ads.some(a=>a.id===campaign))state=await api('deleteAd',{id:campaign,version:state.version});
  if(state.articles.some(a=>a.id===id)){state=await api('deleteArticle',{id,version:state.version});state=await api('purgeArticle',{id,version:state.version})}

  if(completed){assert.equal((await request('/article/'+slug)).status,404);console.log('Hosted acceptance removed isolated records and '+assets.length+' fixture objects')}
 }finally{
  try{if(assets.length)await del(assets.flatMap(path=>[path,path.replace('/media/','/verified/')+'.json']))}finally{await rm(temp,{recursive:true,force:true})}
 }
}


// Remove deterministic fixtures left by older interrupted runs on this QA branch.
const finalState=await api('list');
if(finalState.storage!=='postgres'||finalState.articles.length||finalState.ads.length)throw Error('Preserving fixtures because staging has other records');
const prefix='kynetra-preview/'+Buffer.from('ops/stage-v03-acceptance').toString('base64url')+'/';
const objectKey=prefix+'state.json';
const {get,head,put:saveObject,BlobNotFoundError}=await import('@vercel/blob');
let prior;
try{prior=await head(objectKey)}catch(e){if(!(e instanceof BlobNotFoundError))throw e}
if(prior){
 const obj=await get(objectKey,{access:'private',useCache:false});const legacy=await new Response(obj.stream).json();
 const qa=a=>a.title==='Kynetra staging acceptance'&&a.slug==='acceptance-'+a.id&&a.category==='QA'&&a.html.includes('Edited after conversion');
 if(!legacy.articles.every(qa)||!legacy.ads.every(a=>a.title==='Staging placement check'&&a.url==='https://example.org/'))throw Error('Preserving unrelated staging content');
 if(legacy.articles.length||legacy.ads.length)await saveObject(objectKey,JSON.stringify({...legacy,articles:[],ads:[],version:legacy.version+1}),{access:'private',addRandomSuffix:false,ifMatch:prior.etag,contentType:'application/json'});
}
await del([...fixtureIds].flatMap(id=>[prefix+'media/'+id,prefix+'verified/'+id+'.json']));
console.log('Removed archived staging fixtures and cleared '+fixtureIds.size+' generated media keys.');
