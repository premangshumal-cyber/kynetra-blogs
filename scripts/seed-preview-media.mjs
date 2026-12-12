import {get,put} from '@vercel/blob';
import {createHash} from 'node:crypto';
import {namespace} from '../lib/storage.js';
import {database} from '../lib/database.js';
import {visible} from '../lib/opportunities.js';
export async function seedPreviewMedia(){
 if(process.env.VERCEL_ENV!=='preview'||!['infra/performance-upgrade','integration/infra-experience'].includes(process.env.VERCEL_GIT_COMMIT_REF)||process.env.KYNETRA_MEDIA_SEED_COMMIT!==process.env.VERCEL_GIT_COMMIT_SHA||!process.env.KYNETRA_MEDIA_SEED_COMMIT)return;
 const db=database();
 try{
  const [scope]=(await db.query('SELECT current_database() AS db')).rows;
  if(scope.db!=='kynetra_staging')throw Error('Unexpected staging database');
  const {rows}=await db.query("SELECT DISTINCT o.pdf FROM opportunities o JOIN verified_documents v ON v.id=o.pdf WHERE "+visible);
  if(rows.length>25)throw Error('Seed budget exceeded');
  let total=0;
  for(const {pdf} of rows){
   if(!/^[a-f0-9]{64}\.pdf$/.test(pdf))throw Error('Invalid document');
   const path=namespace()+'media/'+pdf,old=await get(path,{access:'private',useCache:false});
   if(old?.statusCode===200){await old.stream.cancel();continue}
   const source=process.env.VERCEL_GIT_COMMIT_REF==='integration/infra-experience'
    ?'https://57a6551e.kynetra-infra-staging.pages.dev/media/'
    :'https://kynetra.in/api/media?id=';
   const r=await fetch(source+pdf,{signal:AbortSignal.timeout(20000),redirect:'error'});
   if(!r.ok||!r.headers.get('Content-Type')?.startsWith('application/pdf'))throw Error('Public PDF unavailable');
   const chunks=[];for await(const part of r.body){total+=part.byteLength;if(total>16*1024*1024)throw Error('Seed byte budget exceeded');chunks.push(part)}
   const bytes=Buffer.concat(chunks);if(createHash('sha256').update(bytes).digest('hex')!==pdf.slice(0,64))throw Error('Source PDF mismatch');
   await put(path,bytes,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/pdf'});
   const copy=await get(path,{access:'private',useCache:false});if(copy?.statusCode!==200)throw Error('Stage PDF missing');
   const h=createHash('sha256');for await(const chunk of copy.stream)h.update(chunk);
   if(h.digest('hex')!==pdf.slice(0,64))throw Error('Stage PDF readback mismatch');
  }
  console.log('Verified isolated stage media seed',rows.length,'public references');
 }finally{await db.close()}
}
