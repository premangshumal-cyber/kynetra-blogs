import {stagingRead} from './staging-read.mjs';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,relative,extname,join} from 'node:path';
import {blake3} from '@noble/hashes/blake3.js';
import {createHash} from 'node:crypto';
import {stagingRef,stagingPagesOrigin} from '../lib/staging-target.js';
import {verifyReleaseSeal} from './release-seal.mjs';
import {verifyHostedRelease} from './hosted-release-check.mjs';
const [dir,receipt]=process.argv.slice(2);
if(!dir)throw Error('Specify a verified static release directory');
const root=resolve(dir),api='https://api.cloudflare.com/client/v4';
const project='kynetra-infra-staging';
const expected=await verifyReleaseSeal(root);
const globalHeaders=(await readFile(join(root,'_headers'),'utf8')).split('\n/')[0];
if(expected.audience!=='staging'||!globalHeaders.startsWith('/*\n')||
 !/^  X-Robots-Tag: noindex, nofollow$/m.test(globalHeaders)){
 throw Error('Staging requires a non-indexable staging release');
}
const branch=stagingRef(process.env.KYNETRA_PUBLISH_REF??(process.env.GITHUB_ACTIONS==='true'?undefined:'infra/performance-upgrade'),process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_REF_NAME:undefined);
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const control=process.env.CLOUDFLARE_API_TOKEN;
const projectPath='/accounts/'+account+'/pages/projects/'+project;
async function request(path,token,body,method='POST'){
 const json=body!==undefined&&!(body instanceof FormData);
 for(let n=0;n<3;n++){
  const r=await fetch(api+path,{method,redirect:'error',headers:{Authorization:'Bearer '+token,...(json?{'Content-Type':'application/json'}:{})},body:json?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});
  // Only retry idempotent asset operations. Ambiguous deployment submissions require reconciliation.
  if(n<2&&path.startsWith('/pages/assets/')&&[429,502,503,504].includes(r.status)){await r.body?.cancel();await new Promise(ok=>setTimeout(ok,1000*(2**n)));continue}
  if(!r.ok){
   console.log('Pages API rejected '+(path.startsWith('/pages/assets/')?'asset request':path.endsWith('/deployments')?'deployment request':'project request')+' with HTTP '+r.status);
   throw Error('Pages request failed');
  }
  const data=await r.json();if(!data.success)throw Error('Provider rejected '+path);
  return data.result;
 }
}
// Direct deployment must also verify the isolated project, even outside the publisher.
let stableOrigin,movingRead=fetch;
if(!receipt){
 if(!account||!control)throw Error('Staging deployment control access is unavailable');
 const info=await request(projectPath,control,undefined,'GET');
 stableOrigin=stagingPagesOrigin(branch,info);
 if(branch==='integration/infra-experience')movingRead=stagingRead(stableOrigin);
 if(branch==='integration/infra-experience'&&info.production_branch===branch)throw Error('Integration must stay a preview');
}
let jwt=process.env.CLOUDFLARE_PAGES_UPLOAD_JWT;
if(!jwt){if(!account||!control)throw Error('Staging Pages access is unavailable');jwt=(await request(projectPath+'/upload-token',control,undefined,'GET')).jwt}
const types={html:'text/html; charset=utf-8',xml:'application/xml',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',pdf:'application/pdf',png:'image/png',gif:'image/gif',webp:'image/webp',jpg:'image/jpeg',woff2:'font/woff2',webmanifest:'application/manifest+json',ico:'image/x-icon',txt:'text/plain'};
const special=new Set(['_headers','_redirects','_worker.js','_routes.json']);
const manifest={},byHash=new Map();
async function walk(path){
 for(const e of await readdir(path,{withFileTypes:true})){
  const file=join(path,e.name);if(e.isDirectory()){await walk(file);continue}
  if(!e.isFile())throw Error('Release contains a non-regular file');
  const name=relative(root,file);if(special.has(name))continue;
  const bytes=await readFile(file),ext=extname(name).slice(1);
  if(bytes.length>25*1024*1024)throw Error('File budget exceeded');
  const hash=Buffer.from(blake3(Buffer.from(bytes.toString('base64')+ext))).toString('hex').slice(0,32);
  manifest['/'+name]=hash;byHash.set(hash,{file,size:bytes.length,type:types[ext]||'application/octet-stream'});
 }
}
await walk(root);
if(Object.keys(manifest).length>19000)throw Error('File count exceeds staging budget');
const missing=await request('/pages/assets/check-missing',jwt,{hashes:[...byHash.keys()]});
let batch=[],size=0;
async function flush(){if(batch.length)await request('/pages/assets/upload',jwt,batch);batch=[];size=0}
for(const key of missing){
 const f=byHash.get(key);if(!f)throw Error('Unrecognised missing asset');
 if(size+f.size>5*1024*1024||batch.length>=100)await flush();
 batch.push({key,base64:true,value:(await readFile(f.file)).toString('base64'),metadata:{contentType:f.type}});size+=f.size;
}
await flush();
await request('/pages/assets/upsert-hashes',jwt,{hashes:[...byHash.keys()]});
if(receipt){await writeFile(receipt,JSON.stringify(manifest));console.log(JSON.stringify({files:Object.keys(manifest).length,uploaded:missing.length}));}
else{
 const data=new FormData();data.set('manifest',JSON.stringify(manifest));data.set('branch',branch);data.set('commit_hash',process.env.GITHUB_SHA||createHash('sha1').update(JSON.stringify(manifest)).digest('hex'));
 for(const name of special){try{const b=await readFile(join(root,name));data.set(name,new Blob([b],{type:name==='_worker.js'?'application/javascript+module':name==='_routes.json'?'application/json':'text/plain'}),name)}catch(e){if(e.code!=='ENOENT')throw e}}
 const result=await request(projectPath+'/deployments',control,data);
 if(!result.id||!result.url)throw Error('Missing staging deployment receipt');
 // Retry readback during propagation. Never repeat an ambiguous deployment POST.
 const target=new URL(result.url);
 if(target.protocol!=='https:'||!target.hostname.endsWith('.'+project+'.pages.dev'))throw Error('Unexpected staging deployment URL');
 if(!/^[0-9a-f-]{36}$/.test(result.id))throw Error('Unexpected deployment identifier');
 if(target.href!=='https://'+result.id.slice(0,8)+'.'+project+'.pages.dev/')throw Error('Mismatched Pages host');
 const immutableRead=branch==='integration/infra-experience'?stagingRead(target.origin):fetch;
 console.log('Pages deployment accepted',result.id);
 let verified=false;
 for(const delay of [0,1000,2000,4000,8000,16000]){
  if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
  try{
   const results=await Promise.all([target,stableOrigin].map(async origin=>{
    const read=origin===target?immutableRead:movingRead;
    const res=await read(new URL('/_release.json',origin),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!res.ok){await res.body?.cancel();return false}
    const live=await res.json();
    return ['revision','audience','sealVersion','notices','media','files','publicIdSha256'].every(k=>live[k]===expected[k]);
   }));
   if(results.every(Boolean)){verified=true;break}
  }catch{ /* Retry transient network or incomplete response failures. */ }
 }
 if(!verified)throw Error('Staging immutable or moving alias revision verification failed: '+result.id);
 console.log('Verified both staging receipts. Checking immutable URL.');
 const immutableAcceptance=await verifyHostedRelease(root,target.origin,{transport:immutableRead});
 console.log('Checking the moving branch alias.');
 const movingAcceptance=await verifyHostedRelease(root,stableOrigin,{transport:movingRead});
 console.log(JSON.stringify({project,id:result.id,url:result.url,stableOrigin,revision:expected.revision,immutableAcceptance,movingAcceptance}));
}
