import {bridge} from './bridge.js';
import {reconcile} from './sync.js';
import {createHash,timingSafeEqual} from 'node:crypto';
import {concepts,model} from './model.js';
import {dueJob} from './queue.js';
import {waitUntil} from '@vercel/functions';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {gunzip} from 'node:zlib';

// Production requires a separate exact pin and the same verified cutover as Studio.
export function target(env){
 const production=env.VERCEL_ENV==='production';
 const pin=production?env.KYNETRA_PRODUCTION_INDEX_TARGET:env.KYNETRA_INDEX_TARGET;
 if(!pin)return;
 if(production){
  if(env.VERCEL_GIT_REPO_OWNER!=='premangshumal-cyber'||env.VERCEL_GIT_REPO_SLUG!=='kynetra-blogs'||
   env.VERCEL_GIT_COMMIT_REF!=='main'||env.DATABASE_URL||!env.KYNETRA_CANDIDATE_DATABASE_URL)return;
 }else if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='feature/hybrid-ai-search')return;
 try{
  const u=new URL(production?env.KYNETRA_CANDIDATE_DATABASE_URL:env.DATABASE_URL);
  // Supavisor shares hosts between projects. Bind both the tenant and
  // database before moving the same credentials to the session port.
  const pool=/^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname);
  const direct=/^db\.([a-z0-9]{20})\.supabase\.co$/.exec(u.hostname);
  if(pool||direct){
   const tenant=pool?/^[a-z_][a-z0-9_]*\.([a-z0-9]{20})$/.exec(u.username)?.[1]:direct[1];
   const name=u.pathname.slice(1);
   if(!tenant||!u.password||!u.username||!['postgres:','postgresql:'].includes(u.protocol)||
    (pool?!['5432','6543'].includes(u.port):!['','5432'].includes(u.port))||
    (production?name!=='kynetra':!/^[a-z0-9_]+_search$/.test(name))||
    pin!=='db.'+tenant+'.supabase.co/'+name)return;
   u.port='5432';u.search='';u.hash='';
   return {url:u.href,name,...(production?{production:true}:{})};
  }
  u.hostname=u.hostname.replace('-pooler.','.');
  if(!['postgres:','postgresql:'].includes(u.protocol)||u.port&&u.port!=='5432'||
   !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(u.hostname)||
   (production?u.pathname!=='/kynetra':!/^\/[a-z0-9_]+_search$/.test(u.pathname))||
   u.hostname+u.pathname!==pin)return;
  u.search='';u.hash='';
  return {url:u.href,name:u.pathname.slice(1),...(production?{production:true}:{})};
 }catch{return}
}
export function sweepAuthorized(req,env){
 const secret=env.CRON_SECRET;
 if(req.method!=='GET'||!target(env)?.production||!secret||secret.length<32||secret===env.KYNETRA_ADMIN_TOKEN)return false;
 const hash=value=>createHash('sha256').update(value).digest();
 const header=req.headers?.authorization;
 return typeof header==='string'&&timingSafeEqual(hash(header),hash('Bearer '+secret));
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
 // Prune independently of queue activity and remaining worker time. The
 // authenticated sweep must also expire counters on days without any edits.
 const [ticket]=(await q(`WITH expired AS (
   DELETE FROM discovery.metrics
   WHERE current_database()=$1 AND (SELECT model=$2 FROM discovery.settings WHERE singleton)
    AND day < (now() AT TIME ZONE 'UTC')::date-29
  )
  UPDATE discovery.worker_budget SET
   seconds=CASE WHEN day=current_utc THEN least(240,seconds+150) ELSE 150 END,day=current_utc,
   reserved=CASE WHEN day=current_utc THEN least(150,240-seconds) ELSE 150 END,
   until_at=now()+interval '165 seconds'
   FROM (SELECT (now() AT TIME ZONE 'UTC')::date current_utc) d
   WHERE singleton AND current_database()=$1 AND (SELECT enabled AND model=$2 FROM discovery.settings WHERE singleton)
   AND (day<>current_utc OR seconds<=200) AND until_at<=now()
   AND (EXISTS (SELECT 1 FROM discovery.public_jobs WHERE ${dueJob})
    OR EXISTS (SELECT 1 FROM jsonb_array_elements_text($3::text::jsonb) t(topic)
     WHERE NOT EXISTS(SELECT FROM discovery.topics c WHERE c.topic=t.topic)))
   RETURNING reserved,until_at::text AS token`,[plan.name,model,JSON.stringify(plan.production?concepts:[])])).rows;
 if(!ticket)return;
 const start=Date.now();
 try{await run(plan,ticket.reserved)}
 finally{
  const used=Math.max(2,Math.ceil((Date.now()-start)/1000));
  await q(`UPDATE discovery.worker_budget SET seconds=seconds-greatest(0,reserved-$1),until_at=now()
   WHERE singleton AND until_at=$2::timestamptz`,[used,ticket.token]);
 }
}
export async function refresh(db,plan,index=true){
 const mirror=bridge(process.env,'sync');
 try{
  if(index)await drain(db.query,plan);
 }finally{
  if(mirror&&!plan.production&&plan.name==='kynetra_search'){
   for(let attempt=0;attempt<2;attempt++){
    try{await reconcile(db,mirror);break}
    catch{if(attempt)console.warn('Preview search sync deferred')}
   }
  }
 }
}
export function schedule(db,index=true){
 const plan=target(process.env);
 if(plan)waitUntil(refresh(db,plan,index).catch(()=>console.warn('Discovery background worker unavailable')));
}
