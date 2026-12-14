// Exercise the Pages build on the protected Vercel integration preview. Keep
// search shards, generated output and database material out of public/.
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {get} from '@vercel/blob';
import {namespace} from '../lib/storage.js';
import {database} from '../lib/database.js';
import {createRelease} from './static-release.mjs';
import {prepareWorkerCandidate} from './prepare-worker-candidate.mjs';

async function previewMedia(id){
 const file=await get(namespace()+'media/'+id,{access:'private',useCache:false});
 if(file?.statusCode!==200 || file.blob.size>25*1024*1024)throw Error('Missing or oversized isolated preview media');
 return Buffer.from(await new Response(file.stream).arrayBuffer());
}

export async function previewReleaseCheck(){
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='integration/infra-experience')return;
 const db=database();
 if(!db)throw Error('Missing isolated database');
 const dir=await mkdtemp(join(tmpdir(),'kynetra-check-'));
 try{
  const summary=await db.transaction(async query=>{
   await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
   await query("SET LOCAL statement_timeout='15s'");
   const [scope]=(await query('SELECT current_database() AS name')).rows;
   if(scope.name!=='kynetra_staging')throw Error('Expected the isolated staging database');
   // Both variants consume exactly the same read-only snapshot and media bytes.
   // Neither variant is published. This proves build parity, not approval to promote.
   const blobs=new Map();
   const getMedia=id=>{
    if(!blobs.has(id))blobs.set(id,previewMedia(id));
    return blobs.get(id);
   };
   const staging=await createRelease({query},join(dir,'release'),{getMedia});
   const candidate=await createRelease({query},join(dir,'candidate'),{getMedia,audience:'production'});
   assert.deepEqual(candidate.verified,staging.verified);
   assert.equal(candidate.media,staging.media);
   const read=(name,file)=>readFile(join(dir,name,file),'utf8');
   assert.equal(await read('candidate','_data/notices.json'),await read('release','_data/notices.json'));
   assert.doesNotMatch(await read('candidate','_headers'),/x-robots-tag:.*noindex/i);
   assert.match(await read('release','_headers'),/x-robots-tag:.*noindex/i);
   console.log('Dry-run production seal',candidate.revision,'routes and metadata verified');
   return staging;
  });
  console.log('Isolated release verified',JSON.stringify(summary));
  const workerCandidate=await prepareWorkerCandidate(join(dir,'release'),join(dir,'worker-candidate'));
  console.log('Local-only asset-first candidate verified',JSON.stringify(workerCandidate));
 }finally{
  await db.close();
  await rm(dir,{recursive:true,force:true});
 }
}
