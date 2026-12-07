import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {digest,makeBackup,verifyBackup} from '../lib/backup.js';
if(process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='ops/verify-legacy-backup'){
 const source=await get('kynetra-v2/state.json',{access:'private',useCache:false});
 if(source?.statusCode!==200)throw Error('Private snapshot unavailable');
 const bytes=Buffer.from(await new Response(source.stream).arrayBuffer());
 const checksum=digest(bytes),path='kynetra-recovery/legacy/'+checksum+'.json';
 let existing=await get(path,{access:'private',useCache:false});
 if(!existing){
  try{await put(path,bytes,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'})}
  catch(e){if(!(e instanceof BlobPreconditionFailedError))throw e}
  existing=await get(path,{access:'private',useCache:false});
 }
 if(existing?.statusCode!==200)throw Error('Backup read-back unavailable');
 const restored=Buffer.from(await new Response(existing.stream).arrayBuffer());
 if(digest(restored)!==checksum)throw Error('Backup bytes differ');
 const state=verifyBackup(makeBackup(JSON.parse(restored)));
 console.log('Verified private recovery copy',checksum, 'articles',state.articles.length,'campaigns',state.ads.length,'version',state.version);
}
