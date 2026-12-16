// Run only on a SHA-pinned, isolated preview. No routes or production jobs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {get,list} from '@vercel/blob';
import {namespace} from '../../lib/storage.js';
import {digest} from './prepare.mjs';
import {runBatch} from './run.mjs';
import {validateSource} from './download.mjs';

export async function auditObjects(expected,api={list,get},collect){
 const limit=32*1024*1024;
 async function inventory(){
  const rows=[];
  let total=0;
  for(const prefix of ['kynetra-v2/','kynetra-recovery/']){
   let cursor;
   do{
    const page=await api.list({prefix,cursor,limit:100});
    for(const b of page.blobs){
     total+=b.size;
     if(!b.pathname.startsWith(prefix)||!Number.isSafeInteger(b.size)||b.size<0||total>limit||rows.length>=500)throw Error('Inventory limit');
     rows.push({path:b.pathname,size:b.size,version:b.etag||String(b.uploadedAt)});
    }
    if(page.hasMore&&(!page.cursor||page.cursor===cursor||!page.blobs.length))throw Error('Missing cursor');
    cursor=page.hasMore?page.cursor:null;
   }while(cursor);
  }
  return rows.sort((a,b)=>Buffer.compare(Buffer.from(a.path),Buffer.from(b.path)));
 }
 const before=await inventory(),manifest=[];
 let bytes=0;
 if(!before.length)throw Error('Empty store');
 for(const {path,size} of before){
  const response=await api.get(path,{access:'private',useCache:false});
  if(response?.statusCode!==200)throw Error('Object unavailable');
  const hash=createHash('sha256');
  let n=0;const chunks=[];
  for await(const chunk of response.stream){
   n+=chunk.byteLength;
   if(n>size)throw Error('Too large');
   hash.update(chunk);if(collect)chunks.push(chunk);
  }
  if(n!==size)throw Error('Incomplete');
  manifest.push({path,size,sha256:hash.digest('hex')});
  if(collect)collect({...manifest.at(-1),type:response.blob?.contentType},Buffer.concat(chunks));
  bytes+=size;
 }
 if(JSON.stringify(before)!==JSON.stringify(await inventory()))throw Error('Inventory changed');
 return {objects:manifest.length,bytes,match:digest(JSON.stringify(manifest))===expected};
}

export async function previewPdf(url){
 const u=validateSource(url),prefix=namespace();
 if(u.hostname!=='kynetra.in'||!prefix.startsWith('kynetra-preview/'))throw Error('Preview only');
 return readUploaded(u,prefix);
}

export async function productionPdf(url){
 const u=validateSource(url),prefix=namespace();
 if(process.env.VERCEL_ENV!=='production'||u.hostname!=='kynetra.in'||prefix!=='kynetra-v2/')throw Error('Production only');
 return readUploaded(u,prefix);
}

async function readUploaded(u,prefix){
 const id=u.searchParams.get('id');
 const response=await get(prefix+'media/'+id,{access:'private',useCache:false});
 if(response?.statusCode!==200)throw Error('Upload unavailable');
 let size=0;const parts=[];
 for await(const part of response.stream){
  if((size+=part.byteLength)>12000000)throw Error('Upload exceeds limit');
  parts.push(part);
 }
 const data=Buffer.concat(parts);
 if(digest(data)+'.pdf'!==id)throw Error('Invalid preview upload');
 return data;
}

// Existing public document only. Every test write stays inside one rollback.
export async function rehearse(q,encode,read=previewPdf){
 const start=Date.now();
 const snapshot=async id=>(await q(`SELECT to_jsonb(j) AS job,
  (SELECT jsonb_agg(to_jsonb(p) ORDER BY ordinal) FROM discovery.parts p WHERE p.id=j.id) AS links
  FROM discovery.jobs j WHERE id=$1`,[id])).rows[0];
 let id,before,encoded=0,reads=0,links;
 await q('BEGIN');
 try{
  await q("SET LOCAL lock_timeout='2s'");
  await q("SET LOCAL idle_in_transaction_session_timeout='90s'");
  const [row]=(await q(`SELECT o.id FROM opportunities o JOIN discovery.jobs j USING(id,revision)
   WHERE o.state='published' AND o.publish_at<=now() AND o.pdf~'^[a-f0-9]{64}[.]pdf$'
   AND j.state='ready' AND j.source_hash||'.pdf'=o.pdf
   AND EXISTS (SELECT 1 FROM discovery.parts p WHERE p.id=o.id AND p.page>1)
   ORDER BY (SELECT count(*) FROM discovery.parts p WHERE p.id=o.id),o.id LIMIT 1 FOR UPDATE OF j NOWAIT`)).rows;
  assert.ok(row);
  id=row.id;
  before=await snapshot(id);
  const run=()=>runBatch(q,async body=>{encoded++;return encode(body)},async url=>{reads++;return read(url)},1,id);
  // Exercise real embedding generation without deleting any vectors or changing publication.
  await q(`UPDATE opportunities SET title=left(title,100)||' '||gen_random_uuid()::text,revision=revision+1 WHERE id=$1`,[id]);
  assert.equal((await runBatch(q,async()=>{throw Error('Controlled interruption')},read,1,id)).failed,1);
  assert.equal((await run()).indexed,0);
  await q("UPDATE discovery.jobs SET retry_at=now() WHERE id=$1",[id]);
  assert.equal((await run()).indexed,1);
  assert.ok(encoded>0&&reads>0);
  const after=await snapshot(id);
  links=after.links.length;
  assert.equal(after.job.state,'ready');
  assert.equal(after.job.source_hash,before.job.source_hash);
  assert.ok(after.links.some(p=>p.page>1));
  assert.equal((await run()).indexed,0);
  assert.deepEqual(await snapshot(id),after);
  await q(`UPDATE discovery.jobs SET state='running',attempts=1,lease=gen_random_uuid(),
   last_attempt=now()-interval '21 minutes' WHERE id=$1`,[id]);
  assert.equal((await run()).indexed,1);
  assert.deepEqual((await snapshot(id)).links,after.links);
 }finally{await q('ROLLBACK')}
 assert.deepEqual(await snapshot(id),before);
 return {encoded,reads,links,elapsedMs:Date.now()-start,rollback:true};
}
