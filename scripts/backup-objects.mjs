import {get,list} from '@vercel/blob';
import postgres from 'postgres';
import {createHash} from 'node:crypto';
import {readKey,generateKey,createMessage,encrypt,readMessage,decrypt} from 'openpgp';
import {gzipSync,gunzipSync} from 'node:zlib';

const digest=b=>createHash('sha256').update(b).digest('hex');
const limit=32*1024*1024;
async function inventory(){
 const out=[];
 for(const prefix of ['kynetra-v2/','kynetra-recovery/']){
  let cursor;
  do{
   const page=await list({prefix,cursor,limit:100});
   for(const b of page.blobs)out.push({path:b.pathname,size:b.size,version:b.etag||String(b.uploadedAt)});
   if(out.length>500||out.reduce((n,b)=>n+b.size,0)>limit)throw Error('Backup exceeds the bounded capture budget');
   cursor=page.hasMore?page.cursor:undefined;
  }while(cursor);
 }
 return out.sort((a,b)=>a.path.localeCompare(b.path));
}
export async function backupObjects(){
 const job=process.env.VERCEL_GIT_COMMIT_SHA;
 if(!job||process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='infra/performance-upgrade'||process.env.KYNETRA_BLOB_BACKUP_COMMIT!==job)return;
 const sql=postgres(process.env.KYNETRA_BLOB_BACKUP_TARGET,{max:1,ssl:'require',prepare:false,connect_timeout:10});
 try{
  const [scope]=await sql`SELECT current_database() AS db,current_user AS role`;
  if(scope.role!=='kynetra_backup_writer_20261213'||scope.db!=='kynetra')throw Error('Unexpected backup destination');
  // Require the previously verified recovery-branch packet before any new write.
  const [baseline]=await sql`SELECT checksum, encode(sha256(packet),'hex') AS actual FROM kynetra_blob_recovery.sealed WHERE job='479c1c850d9f87ab67fd81028ff4c974476cc5d5'`;
  if(!baseline||baseline.checksum!=='954b13ba89ae2509da70fb57aacbf65fc9d6d4a392e45047d793b514dab8dc11'||baseline.actual!==baseline.checksum)throw Error('Unexpected or damaged recovery destination');
  const existing=await sql`SELECT checksum FROM kynetra_blob_recovery.sealed WHERE job=${job}`;
  if(existing.length){console.log('Existing private object backup retained');return}
  // A separate public recipient is pinned to the owner-held database recovery key.
  const owner=await readKey({armoredKey:process.env.KYNETRA_OFFLINE_PUBLIC});
  if(owner.isPrivate())throw Error('Public recipient required');
  const previous=await readKey({armoredKey:process.env.KYNETRA_BACKUP_RECIPIENT});
  if(owner.getFingerprint()===previous.getFingerprint())throw Error('Duplicate recovery recipient');
  const verifier=await generateKey({type:'ecc',curve:'curve25519Legacy',userIDs:[{name:'Ephemeral restore drill'}],format:'object'});
  const before=await inventory(),entries=[];let total=0;
  if(!before.length)throw Error('No production objects found');
  for(const b of before){
   const source=await get(b.path,{access:'private',useCache:false});
   if(source?.statusCode!==200)throw Error('Source changed during backup');
   const chunks=[];let len=0;
   for await(const part of source.stream){
    len+=part.byteLength;if(len>b.size||len+total>limit)throw Error('Object exceeds capture budget');chunks.push(part);
   }
   const bytes=Buffer.concat(chunks);
   if(bytes.length!==b.size)throw Error('Incomplete object');
   const id=b.path.match(/\/media\/([a-f0-9]{64})\./)?.[1],sha256=digest(bytes);
   if(id&&id!==sha256)throw Error('Source content hash mismatch');
   entries.push({...b,type:source.blob.contentType,sha256,data:bytes.toString('base64')});total+=len;
  }
  if(JSON.stringify(before)!==JSON.stringify(await inventory()))throw Error('Object inventory changed; capture again');
  const plain=gzipSync(Buffer.from(JSON.stringify({format:'kynetra-object-recovery/1',entries})));
  const packet=Buffer.from(await encrypt({message:await createMessage({binary:plain}),encryptionKeys:[owner,verifier.publicKey],format:'binary'}));
  const sha=digest(packet);
  await sql.begin(async tx=>{
   await tx`INSERT INTO kynetra_blob_recovery.sealed(job,packet,checksum,objects,total_bytes) VALUES(${job},${packet},${sha},${entries.length},${total})`;
   const [saved]=await tx`SELECT packet FROM kynetra_blob_recovery.sealed WHERE job=${job}`;
   if(digest(saved.packet)!==sha)throw Error('Stored packet checksum mismatch');
   const restored=await decrypt({message:await readMessage({binaryMessage:saved.packet}),decryptionKeys:verifier.privateKey,format:'binary'});
   const manifest=JSON.parse(gunzipSync(Buffer.from(restored.data)).toString());
   if(manifest.entries.length!==entries.length||manifest.entries.some((e,i)=>e.path!==entries[i].path||e.size!==entries[i].size||digest(Buffer.from(e.data,'base64'))!==entries[i].sha256))throw Error('Object restore comparison failed');
  });
  console.log('Verified encrypted private object recovery',JSON.stringify({objects:entries.length,bytes:total,sha256:sha}));
 }finally{await sql.end()}
}
