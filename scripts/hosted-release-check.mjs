// Read-only acceptance of a sealed isolated release. Never authenticates or writes.
// The injected transport is for deterministic tests; production uses HTTPS fetch.
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {verifyReleaseSeal} from './release-seal.mjs';

const project='kynetra-infra-staging.pages.dev';
const sha=b=>createHash('sha256').update(b).digest('hex');
const check=(ok,what)=>{
 if(ok)return;
 // The log can be public. Only a fixed category is safe, never a URL or response.
 const category=what.match(/^(?:asset HTTP [0-9]{3}|JSON HTTP [0-9]{3}|missing body|asset bytes|oversized asset|HTML content type|staging noindex|JSON mismatch|mobile noindex|listing membership|listing headers|listing envelope|listing ID set|pagination termination|legacy redirect|private route|detail ETag validation|PDF range headers|PDF range bytes)(?= |$)/)?.[0];
 if(category)console.log('Hosted check failed:',category);
 throw Error('Hosted staging acceptance failed: '+what);
};
export async function verifyHostedRelease(root,origin,{transport=fetch}={}){
 const target=new URL(origin);
 check(target.protocol==='https:'&&!target.port&&!target.username&&!target.password&&target.pathname==='/'&&!target.search&&!target.hash&&
  (target.hostname===project||target.hostname.endsWith('.'+project)), 'unexpected staging host');
 const receipt=await verifyReleaseSeal(root);
 check(receipt.audience==='staging','staging audience');
 const map=JSON.parse(await readFile(join(root,'_data/notices.json'),'utf8'));
 const ids=Object.keys(map).sort();
 check(ids.length<=1000,'notice audit budget');
 let requests=0,retries=0;
 async function get(path,headers={}){
  check(path.startsWith('/')&&!path.startsWith('//'),'unsafe path');
  for(let attempt=0;;attempt++){
   requests++;
   check(requests<=4600,'request audit budget');
   let r;
   try{
    r=await transport(new URL(path,target),{method:'GET',headers,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(20000)});
   }catch(e){
    if(attempt>=2||retries>=6||!['TypeError','TimeoutError'].includes(e.name))throw e;
   }
   if(r){
    if(![502,503,504].includes(r.status)||attempt>=2||retries>=6)return r;
    await r.body?.cancel();
   }
   // Only retry transient GET failures. Integrity errors and redirects stay fatal.
   retries++;
   await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
 }
 async function bytes(path,expected,{html=false}={}){
  const r=await get(path);
  check(r.status===200,'asset HTTP '+r.status+' '+path);
  if(html){
   check(r.headers.get('content-type')?.includes('text/html'),'HTML content type');
   check(/\bnoindex\b/i.test(r.headers.get('x-robots-tag')||''),'staging noindex');
  }
  const reader=r.body?.getReader();
  check(reader,'missing body');
  const digest=createHash('sha256');let len=0;
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    len+=value.length;
    check(len<=expected.length,'oversized asset '+path);
    digest.update(value);
   }
  }finally{await reader.cancel().catch(()=>{});}
  check(len===expected.length&&digest.digest('hex')===sha(expected),'asset bytes '+path);
 }
 async function json(path,expected){
  const r=await get(path);
  check(r.status===200,'JSON HTTP '+r.status+' '+path);
  if(path.startsWith('/api/public-notices?'))check(/\bnoindex\b/i.test(r.headers.get('x-robots-tag')||''),'mobile noindex');
  const value=await r.json();
  check(isDeepStrictEqual(value,expected),'JSON mismatch '+path);
  return r.headers.get('etag');
 }
 await json('/_release.json',receipt);
 await bytes('/',await readFile(join(root,'index.html')),{html:true});
 await bytes('/sitemap.xml',await readFile(join(root,'sitemap.xml')));
 const membership={open:[],upcoming:[],archived:[]};
 for(const id of ids){
  const path=map[id];
  check(/^[a-f0-9-]{36}$/.test(id)&&path.startsWith('/notice/')&&path.endsWith('/'),'canonical path');
  await bytes(path,await readFile(join(root,path.slice(1),'index.html')),{html:true});
  const api='/api/public-notices?id='+id;
  const item=JSON.parse(await readFile(join(root,'_data/item-'+id+'.json'),'utf8'));
  check(item.id===id && Object.hasOwn(membership,item.status),'sealed item membership');
  membership[item.status].push(id);
  const etag=await json(api,{version:1,item});
  check(!!etag,'missing detail ETag');
  const cached=await get(api,{'If-None-Match':etag});
  check(cached.status===304,'detail ETag validation');
  await cached.body?.cancel();
  const alias=await get('/notification/'+id+'/');
  check(alias.status===308&&new URL(alias.headers.get('location')||'/',target).href===new URL(path,target).href,'legacy redirect');
  await alias.body?.cancel();
 }
 // Independently traverse hosted pagination. A matching count alone can hide
 // a stale listing, a duplicate or an ID on the wrong side of a deadline.
 const seen=new Set();
 for(const archive of [0,1]){
  const listed=[];
  for(let page=1;page<=Math.ceil(ids.length/24)+1;page++){
   const r=await get('/api/public-notices?archive='+archive+'&page='+page);
   check(r.status===200 && /noindex/i.test(r.headers.get('x-robots-tag')||''),'listing headers');
   const data=await r.json();
   check(data.version===1 && data.page===page && Array.isArray(data.items) &&
    typeof data.more==='boolean' && data.items.length<=24,'listing envelope');
   for(const row of data.items){
    check(!seen.has(row.id) && Object.hasOwn(membership,row.status) &&
     membership[row.status].includes(row.id) && (row.status==='archived')===!!archive,'listing membership');
    seen.add(row.id);listed.push(row.id);
   }
   if(!data.more)break;
   check(data.items.length && page<=Math.ceil(ids.length/24),'pagination termination');
  }
  const expected=archive?membership.archived:[...membership.open,...membership.upcoming];
  check(isDeepStrictEqual(listed.sort(),expected.sort()),'listing ID set');
 }
 const statuses=Object.fromEntries(Object.entries(membership).map(([state,group])=>
  [state,{count:group.length,sha256:sha(group.sort().join('\n'))}]));
 for(const path of ['/_data/context.json','/draft/','/preview/','/api/public-notices?id=00000000-0000-0000-0000-000000000000']){
  const r=await get(path);check(r.status===404,'private route '+path);await r.body?.cancel();
 }
 let media=[];
 try{media=await readdir(join(root,'media'))}catch(e){if(e.code!=='ENOENT')throw e}
 check(media.length<=100,'media audit budget');
 for(const name of media){
  const original=await readFile(join(root,'media',name));
  await bytes('/media/'+name,original);
  if(name.endsWith('.pdf')){
   await bytes('/api/media?id='+name,original);
   const end=Math.min(63,original.length-1);
   for(const path of ['/media/'+name,'/api/media?id='+name]){
    const r=await get(path,{Range:'bytes=0-'+end,'Accept-Encoding':'identity'});
    check(r.status===206&&r.headers.get('content-range')==='bytes 0-'+end+'/'+original.length,'PDF range headers');
    check(Buffer.from(await r.arrayBuffer()).equals(original.subarray(0,end+1)),'PDF range bytes');
   }
  }
 }
 return {notices:ids.length,media:media.length,requests,retries,revision:receipt.revision,statuses};
}
