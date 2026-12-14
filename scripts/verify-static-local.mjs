import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createRelease} from './static-release.mjs';
import {createHash} from 'node:crypto';
const [pgPath,out,baseline]=process.argv.slice(2);
if(!pgPath||!out||!baseline)throw Error('Supply a locally restored database, a new release directory, and the original checkout');
const root=resolve(out),pg=await PGlite.create(resolve(pgPath));
const db={query:pg.query.bind(pg)};
const loadPdf=async id=>{
 const data=await readFile(resolve(process.env.KYNETRA_VERIFIED_MEDIA_DIR,id));
 assert.equal(createHash('sha256').update(data).digest('hex'),id.split('.')[0]);return data;
};
const summary=process.env.KYNETRA_VERIFY_EXISTING==='1'?JSON.parse(await readFile(joinRoot('_release.json'),'utf8')):await createRelease(db,root,{getMedia:loadPdf});
function joinRoot(file){return resolve(root,file)}
console.log(JSON.stringify(summary));
const {readerHandler}=await import(pathToFileURL(resolve(baseline,'api/reader.js')));
const reader=readerHandler({db});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.pdf':'application/pdf','.xml':'application/xml','.woff2':'font/woff2','.txt':'text/plain'};
// Model the generated Pages global response headers on local ASSETS reads.
const globalHeaders=Object.fromEntries((await readFile(joinRoot('_headers'),'utf8'))
 .split('\n/')[0].split('\n').slice(1).filter(Boolean).map(line=>{
  const boundary=line.indexOf(':');
  if(boundary<1)throw Error('Invalid global release header');
  return [line.slice(0,boundary).trim(),line.slice(boundary+1).trim()];
 }));
async function asset(req,dir,url){
 const name=resolve(dir,'.'+decodeURIComponent(url.pathname));
 if(name!==dir&&!name.startsWith(dir+'/'))return new Response(null,{status:404});
 try{
  const path=(await stat(name)).isDirectory()?name+'/index.html':name;
  const bytes=await readFile(path);const headers={...(dir===root?globalHeaders:{}),'Content-Type':mime[extname(path)]||'application/octet-stream'};
  return new Response(req.method==='HEAD'?null:bytes,{headers});
 }catch{return new Response(null,{status:404})}
}
const worker=(await import(pathToFileURL(root+'/_worker.js'))).default;
const bindings={ASSETS:{fetch:async input=>{
 const a=new Request(input);
 return asset(a,root,new URL(a.url));
}}};
if(process.env.KYNETRA_LOCAL_ACCEPTANCE==='1'){
 const {verifyHostedRelease}=await import('./hosted-release-check.mjs');
 // Keep the simulated origin intact for absolute legacy redirects. No network transport.
 try{
  const result=await verifyHostedRelease(root,'https://integration-infra-experience.kynetra-infra-staging.pages.dev',{
   transport:(url,opts)=>worker.fetch(new Request(url,opts),bindings)
  });
  console.log(JSON.stringify({localAcceptance:result}));
 }finally{await pg.close()}
 process.exit(0);
}
const reference=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 req.query=Object.fromEntries(u.searchParams);req.query.route=u.pathname.slice(1);
 res.status=n=>{res.statusCode=n;return res};res.send=body=>res.end(body);
 if(u.pathname==='/studio')u.pathname='/studio.html';
 const r=await asset(req,resolve(baseline,'public'),u);
 if(r.ok){res.setHeader('Content-Type',r.headers.get('Content-Type'));res.end(Buffer.from(await r.arrayBuffer()));return}
 return reader(req,res);
});
const stage=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 const request=new Request(u,{method:req.method,headers:req.headers});
 const r=await worker.fetch(request,bindings);
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
});
for(const s of [reference,stage])await new Promise(ok=>s.listen(0,'127.0.0.1',ok));
const a='http://127.0.0.1:'+reference.address().port,b='http://127.0.0.1:'+stage.address().port;
console.log(JSON.stringify({reference:a,staging:b}));
if(process.env.KYNETRA_LOCAL_PORTS){const {writeFile}=await import('node:fs/promises');await writeFile(process.env.KYNETRA_LOCAL_PORTS,JSON.stringify({reference:a,staging:b}))}
process.once('SIGTERM',()=>Promise.all([reference,stage].map(s=>new Promise(ok=>s.close(ok)))).then(()=>pg.close()));
