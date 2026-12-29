import {opportunityHandler} from '../api/opportunities.js';
// Loopback-only integration harness. PostgreSQL executes locally in PGlite.
// The private filesystem adapter exercises object transfer without spending provider quota.
import http from 'node:http';
import {PGlite} from '@electric-sql/pglite';
import {readFile,writeFile,mkdir,stat,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes,createHash} from 'node:crypto';
import {contentHandler} from '../api/content.js';
import {accountsHandler} from '../api/accounts.js';
import {managementHandler} from '../api/management.js';
import {readerHandler} from '../api/reader.js';
import {authorised} from '../lib/session.js';
import {readable} from '../api/media.js';
import content from '../lib/content.bundle.cjs';
export async function testServer(){
 const directory=await mkdtemp(join(tmpdir(),'kynetra-test-'));const pg=new PGlite();
 await pg.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
 const db={query:pg.query.bind(pg),transaction:fn=>pg.transaction(tx=>fn(tx.query.bind(tx)))};
 const api=contentHandler({db}),reader=readerHandler({db}),secret=randomBytes(32).toString('hex');process.env.KYNETRA_ADMIN_TOKEN=secret;
 const mt={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',txt:'text/plain',pdf:'application/pdf',ico:'image/x-icon',webmanifest:'application/manifest+json',png:'image/png',gif:'image/gif',webp:'image/webp',jpg:'image/jpeg'};
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');req.query=Object.fromEntries(url.searchParams);
   res.status=n=>{res.statusCode=n;return res};res.json=d=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(d))};res.send=d=>res.end(d);
   const localObject=url.pathname.startsWith('/__test_object/');
   if(req.method==='POST'){const chunks=[];for await(const c of req)chunks.push(c);req.body=JSON.parse(Buffer.concat(chunks).toString()||'{}')}
   if(url.pathname==='/api/opportunities')return await opportunityHandler(db)(req,res);
   if(url.pathname==='/api/accounts')return await accountsHandler(db)(req,res);
   if(url.pathname==='/api/management')return await managementHandler(db)(req,res);
   if(url.pathname==='/api/content')return await api(req,res);
   if(url.pathname==='/api/media' || localObject){
    const id=req.query.id||req.body?.id||url.pathname.split('/').at(-1);
    if(!content.assetId(id)&&!content.documentId(id))return res.status(400).end();
    const target=join(directory,id);
    if(req.method==='GET'&&!localObject){
     if(!authorised(req)&&!await readable(id,db))return res.status(404).end();
     res.setHeader('content-type',mt[id.split('.').at(-1)]);try{return res.end(await readFile(target))}catch{return res.status(404).end()}
    }
    if(!authorised(req))return res.status(401).end();
    if(req.method==='POST'&&!localObject){const exists=await stat(target).then(()=>true,()=>false);return res.json(exists?{exists:true}:{localUpload:'/__test_object/'+id})}
    if(req.method==='PUT'&&localObject){const chunks=[];for await(const c of req)chunks.push(c);const bytes=Buffer.concat(chunks);if(createHash('sha256').update(bytes).digest('hex')!==id.split('.')[0])return res.status(400).end();await writeFile(target,bytes);if(id.endsWith('.pdf'))await db.query('INSERT INTO verified_documents VALUES($1) ON CONFLICT DO NOTHING',[id]);return res.end()}
    return res.status(405).end();
   }
   const path=url.pathname==='/studio'?'/studio.html':url.pathname;
   if(/^\/(?:[\w-]+\.(?:js|css|html|txt|svg|png|ico|webmanifest)|assets\/(?:theme|notice-detail)(?:\.interaction)?\.css|assets\/experience\.css|fonts\/[\w.-]+|pdf-assets\/(?:cmaps|standard_fonts)\/[\w.-]+|ocr-assets\/v7\/[\w.-]+)$/.test(path)){
    try{const b=await readFile(join('public',path));res.setHeader('Content-Type',mt[path.split('.').at(-1)]||'application/octet-stream');if(path==='/ocr-assets/v7/worker.min.js')res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'");return res.end(b)}catch{return res.status(404).end()}
   }
   req.query.route=url.pathname.slice(1);return await reader(req,res);
  }catch(e){console.error('Integration server',e.message);if(!res.headersSent)res.statusCode=500;res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {url:'http://127.0.0.1:'+server.address().port,secret,db,close:async()=>{await new Promise(resolve=>server.close(resolve));await pg.close();await rm(directory,{recursive:true,force:true})}};
}

