import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,rename,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join,dirname,basename} from 'node:path';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {get,list,put} from '@vercel/blob';

const [mode,name]=process.argv.slice(2);
if(!name||!['capture','verify','restore'].includes(mode))throw Error('Use capture, verify or restore followed by a private backup directory.');
const target=resolve(name);
function run(bin,args){
 if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL to the intended database.');
 const u=new URL(process.env.DATABASE_URL);
 const env={...process.env,PGHOST:u.hostname,PGPORT:u.port||'5432',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:decodeURIComponent(u.pathname.slice(1)),PGSSLMODE:u.searchParams.get('sslmode')||'require'};
 return new Promise((ok,fail)=>{const p=spawn(bin,args,{env,stdio:['ignore','pipe','ignore']});const chunks=[];p.stdout.on('data',c=>chunks.push(c));p.once('error',()=>fail(Error(bin+' unavailable')));p.once('exit',code=>code===0?ok(Buffer.concat(chunks).toString()):fail(Error(bin+' failed; check database connectivity and client version.')))});
}
async function hash(file){const h=createHash('sha256');for await(const c of createReadStream(file))h.update(c);return h.digest('hex')}
async function* objects(){
 let cursor;
 do{const page=await list({prefix:'kynetra-v2/',limit:100,cursor});yield* page.blobs;cursor=page.hasMore?page.cursor:undefined}while(cursor);
}
async function verify(dir){
 const m=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
 if(m.format!=='kynetra-disaster-recovery/1'||!Array.isArray(m.objects))throw Error('Invalid manifest.');
 if(await hash(join(dir,'database.dump'))!==m.databaseHash)throw Error('Database dump checksum mismatch.');
 const seen=new Set();
 for(const asset of m.objects){
  if(!/^[a-f0-9]{64}$/.test(asset.digest)||!/^kynetra-v2\/[A-Za-z0-9_./-]+$/.test(asset.path)||asset.path.includes('..')||seen.has(asset.path))throw Error('Invalid object manifest.');
  seen.add(asset.path);if(await hash(join(dir,'objects',asset.digest))!==asset.digest)throw Error('Object checksum mismatch.');
 }
 return m;
}
if(mode==='capture'){
 await mkdir(dirname(target),{recursive:true});const dir=await mkdtemp(join(dirname(target),'.'+basename(target)+'-'));
 await mkdir(join(dir,'objects'),{mode:0o700});await run('pg_dump',['--format=custom','--no-owner','--no-acl','--file='+join(dir,'database.dump')]);
 const m={format:'kynetra-disaster-recovery/1',createdAt:new Date().toISOString(),databaseHash:await hash(join(dir,'database.dump')),objects:[]};
 for await(const object of objects()){
  const source=await get(object.pathname,{access:'private',useCache:false});if(source?.statusCode!==200)throw Error('Object disappeared during capture. Retry with writes paused.');
  const h=createHash('sha256'),tmp=join(dir,'asset.part');
  await pipeline(Readable.fromWeb(source.stream),new Transform({transform(chunk,enc,cb){h.update(chunk);cb(null,chunk)}}),createWriteStream(tmp,{mode:0o600}));
  const digest=h.digest('hex');await rename(tmp,join(dir,'objects',digest));
  m.objects.push({path:object.pathname,digest,type:source.blob.contentType||'application/octet-stream',size:object.size});
 }
 await writeFile(join(dir,'manifest.json'),JSON.stringify(m,null,2),{mode:0o600});await verify(dir);
 await rename(dir,target);console.log('Verified private database dump and',m.objects.length,'objects.');
}else{
 const m=await verify(target);
 if(mode==='restore'){
  const tables=await run('psql',['--no-psqlrc','-Atc',"SELECT count(*) FROM pg_tables WHERE schemaname='public'"]);
  if(tables.trim()!=='0')throw Error('Restore target must be a new, empty database.');
  // Existing objects are accepted only when byte-identical, so an interrupted restore is retryable.
  for await(const object of objects())if(!m.objects.some(a=>a.path===object.pathname))throw Error('Destination store contains unrelated objects.');
  for(const a of m.objects){
   let existing=await get(a.path,{access:'private',useCache:false});
   if(!existing){await put(a.path,createReadStream(join(target,'objects',a.digest)),{access:'private',allowOverwrite:false,addRandomSuffix:false,contentType:a.type,multipart:a.size>8*1024*1024});existing=await get(a.path,{access:'private',useCache:false})}
   if(existing?.statusCode!==200)throw Error('Restored object unavailable.');
   const h=createHash('sha256');for await(const c of Readable.fromWeb(existing.stream))h.update(c);if(h.digest('hex')!==a.digest)throw Error('Destination object differs. Restore into a clean store.');
  }
  await run('pg_restore',['--single-transaction','--exit-on-error','--no-owner','--no-acl',join(target,'database.dump')]);
 }
 console.log(mode==='verify'?'Backup verified.':'Restore finished. Check application counts, media and sign-in against the isolated destination before cutover.');
}

