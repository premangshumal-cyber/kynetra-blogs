import {waitUntil} from '@vercel/functions';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {gunzip} from 'node:zlib';

// No implicit activation on forks, production or a database from another branch.
export function target(env){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='feature/hybrid-ai-search'||!env.KYNETRA_INDEX_TARGET)return;
 try{
  const u=new URL(env.DATABASE_URL);
  u.hostname=u.hostname.replace('-pooler.','.');
  if(!['postgres:','postgresql:'].includes(u.protocol)||u.port&&u.port!=='5432'||
   !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(u.hostname)||!/^\/[a-z0-9_]+_search$/.test(u.pathname)||
   u.hostname+u.pathname!==env.KYNETRA_INDEX_TARGET)return;
  u.search='';u.hash='';
  return {url:u.href,name:u.pathname.slice(1)};
 }catch{return}
}
export async function unpack(dir){
 // Trusted build output only. Private files are never served by the reader.
 const root=join(process.cwd(),'worker-private');
 const names=JSON.parse(await readFile(join(root,'files.json'),'utf8'));
 for(const [i,name] of names.entries()){
  if(name.split('/').some(part=>!part||part==='.'||part==='..'))throw Error('Invalid file');
  const path=join(dir,name);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,await promisify(gunzip)(await readFile(join(root,i+'.gz'))),{flag:'wx',mode:0o600});
 }
}
async function launch(plan,seconds){
 const dir=await mkdtemp(join(tmpdir(),'kynetra-'));
 try{
  const end=Date.now()+seconds*1000;
  await unpack(dir);
  const left=end-Date.now();
  if(left<20000)return;
  const {PATH,VERCEL_ENV,VERCEL_GIT_COMMIT_REF,BLOB_READ_WRITE_TOKEN}=process.env;
  const {stdout}=await promisify(execFile)(process.execPath,[join(dir,'runtime.mjs')],{
   cwd:dir,timeout:left,killSignal:'SIGKILL',maxBuffer:4096,
   env:{PATH,VERCEL_ENV,VERCEL_GIT_COMMIT_REF,BLOB_READ_WRITE_TOKEN,DISCOVERY_DATABASE_URL:plan.url,
    DISCOVERY_DATABASE_NAME:plan.name,DISCOVERY_DEADLINE:String(end)}});
  const report=JSON.parse(stdout);
  console.log('Discovery background jobs',Number(report.processed),'peak KiB',Number(report.peakKiB));
 }finally{await rm(dir,{recursive:true,force:true})}
}
export async function drain(q,plan,run=launch){
 // Atomically reserve wall time before loading the model. A lost invocation
 // forfeits its full reservation. The counter resets at midnight UTC.
 const [ticket]=(await q(`UPDATE discovery.worker_budget SET
   seconds=CASE WHEN day=current_utc THEN least(240,seconds+150) ELSE 150 END,day=current_utc,
   reserved=CASE WHEN day=current_utc THEN least(150,240-seconds) ELSE 150 END,
   until_at=now()+interval '165 seconds'
   FROM (SELECT (now() AT TIME ZONE 'UTC')::date current_utc) d
   WHERE singleton AND current_database()=$1 AND (SELECT enabled FROM discovery.settings WHERE singleton)
   AND (day<>current_utc OR seconds<=200) AND until_at<=now()
   AND EXISTS (SELECT 1 FROM discovery.public_jobs WHERE state='pending' OR
    (state='running' AND last_attempt<now()-interval '20 minutes'))
   RETURNING reserved,until_at::text AS token`,[plan.name])).rows;
 if(!ticket)return;
 const start=Date.now();
 try{await run(plan,ticket.reserved)}
 finally{
  const used=Math.max(2,Math.ceil((Date.now()-start)/1000));
  await q(`UPDATE discovery.worker_budget SET seconds=seconds-greatest(0,reserved-$1),until_at=now()
   WHERE singleton AND until_at=$2::timestamptz`,[used,ticket.token]);
 }
}
export function schedule(db){
 const plan=target(process.env);
 if(plan)waitUntil(drain(db.query,plan).catch(()=>console.warn('Discovery background worker unavailable')));
}
