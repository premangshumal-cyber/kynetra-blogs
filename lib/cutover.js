import {isDeepStrictEqual} from 'node:util';
import {BlobPreconditionFailedError} from '@vercel/blob';
import {digest,makeBackup,verifyBackup} from './backup.js';
import {migrateIntoEmpty,snapshot} from './repository.js';

export async function cutover({db,store,path,recoveryPrefix,mode,log=console.log}){
 const {get,head,put}=store;
 if(!['prepare','activate'].includes(mode))throw Error('Invalid migration operation');

 const options={access:'private',useCache:false};
 async function bytesAt(key){
  const file=await get(key,options);
  if(file?.statusCode!==200)throw Error('Private publishing snapshot unavailable');
  return Buffer.from(await new Response(file.stream).arrayBuffer());
 }
 // The validator belongs to the pre-read version. Any intervening save makes
 // the final conditional write fail and leaves the live route on the old store.
 const {etag}=await head(path);
 const raw=await bytesAt(path),source=JSON.parse(raw);
 if(source.kynetraCutover){
  const {rows}=await db.query('SELECT source_sha FROM publishing_cutover WHERE singleton=1');
  if(rows[0]?.source_sha!==source.kynetraCutover)throw Error('Active database identity mismatch');
  log('The verified production database is already active.');
 }else{
  const sha=digest(raw),backup=recoveryPrefix+sha+'.json';
  const exists=await get(backup,options);
  if(exists?.stream)await exists.stream.cancel();
  if(!exists){
   try{await put(backup,raw,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'})}
   catch(error){if(!(error instanceof BlobPreconditionFailedError))throw error}
  }
  const copy=await bytesAt(backup);
  if(digest(copy)!==sha)throw Error('Recovery object differs from the live source');
  const original=verifyBackup(makeBackup(JSON.parse(copy)));
  const stored=await db.transaction(q=>snapshot(q));
  if(!stored.version&&!stored.articles.length&&!stored.ads.length)await migrateIntoEmpty(db,original);
  const target=await db.transaction(q=>snapshot(q));
  const ordered=rows=>[...rows].sort((a,b)=>a.id.localeCompare(b.id));
  if(target.version!==original.version||['articles','ads'].some(k=>!isDeepStrictEqual(ordered(target[k]),ordered(original[k]))))throw Error('Candidate differs from the source. Publishing remains on its existing store.');
  const {rows}=await db.query('INSERT INTO publishing_cutover(singleton,source_sha) VALUES(1,$1) ON CONFLICT(singleton) DO UPDATE SET source_sha=excluded.source_sha WHERE publishing_cutover.source_sha=excluded.source_sha RETURNING source_sha',[sha]);
  if(rows[0]?.source_sha!==sha)throw Error('Candidate is associated with another source');
  if(digest(await bytesAt(path))!==sha)throw Error('A live edit arrived during verification. Retry against the new snapshot.');
  log('Migration verified',original.articles.length,'articles,',original.ads.length,'campaigns, version',original.version,'and recovery SHA-256',sha);
  if(mode==='activate'){
   await put(path,JSON.stringify({...source,kynetraCutover:sha}),{access:'private',addRandomSuffix:false,ifMatch:etag,contentType:'application/json'});
   log('Verified database activated using the source object validator.');
  }
 }
}
