import {dueJob} from '../../lib/discovery/queue.js';
// Operator-run only. There is no web endpoint that accepts a download URL.
import postgres from 'postgres';
import {model} from '../../lib/discovery/model.js';
import {prepare,encoder,concepts,digest,source} from './prepare.mjs';
import {download,mediaReader} from './download.mjs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
// q must be pinned to a dedicated PostgreSQL session. Never use a transaction pooler.
const key=71837245;
export async function runBatch(q,encode,fetchPdf,max=3,noticeId=null){
 if(noticeId!==null&&(typeof noticeId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(noticeId)))throw Error('Invalid notice UUID');
 if(!Number.isInteger(max)||max<1||max>10)throw Error('Expected a batch of 1–10');
 const config=(await q('SELECT model FROM discovery.settings WHERE singleton')).rows[0];
 if(config?.model!==model)throw Error('Unexpected model');
 if(!(await q('SELECT pg_try_advisory_lock($1::bigint) AS acquired',[key])).rows[0].acquired)return {busy:true};
 try{return await processQueue(q,encode,fetchPdf,max,noticeId)}
 finally{await q('SELECT pg_advisory_unlock($1::bigint)',[key])}
}
// Each successful insert is a checkpoint. Topic vectors use the query prefix.
export async function seedTopics(q,encode,limit=concepts.length,until=Infinity){
 const config=(await q('SELECT enabled,model FROM discovery.settings WHERE singleton')).rows[0];
 if(config?.model!==model||(!config.enabled&&Number.isFinite(until)))return 0;
 const cached=new Set((await q('SELECT topic FROM discovery.topics')).rows.map(r=>r.topic));
 let added=0;
 for(const topic of concepts){
  if(added>=limit||Date.now()>=until)break;
  if(cached.has(topic))continue;
  const vector=await encode(topic,true);
  await q('INSERT INTO discovery.topics VALUES($1,$2) ON CONFLICT DO NOTHING',[topic,JSON.stringify(vector)]);
  added++;
 }
 return added;
}
async function processQueue(q,encode,fetchPdf,max,noticeId){
 const report={indexed:0,unchanged:0,failed:0,partial:0,superseded:0};
 // A crash on the final attempt must not result in an infinite retry loop.
 await q(`UPDATE discovery.jobs SET state='failed',lease=null,error='Interrupted worker',retry_at=null
  WHERE ($1::uuid IS NULL OR id=$1) AND state='running' AND attempts>=3 AND last_attempt<now()-interval '20 minutes'`,[noticeId]);

 if(noticeId===null){
  await seedTopics(q,encode);
  await q("DELETE FROM discovery.metrics WHERE day<(now() AT TIME ZONE 'UTC')::date-29");
 }
 for(let i=0;i<(noticeId===null?max:1);i++){
  const lease=randomUUID();
  const row=(await q(`WITH next AS (
    SELECT * FROM discovery.public_jobs
    WHERE ($2::uuid IS NULL OR id=$2) AND ${dueJob}
    ORDER BY (publication='published' AND (closes IS NULL OR closes>=(now() AT TIME ZONE 'Asia/Kolkata')::date)) DESC, (state='pending') DESC,retry_at NULLS FIRST,publish_at DESC,closes,id LIMIT 1
   ), claimed AS (
    INSERT INTO discovery.jobs AS j(id,revision,lease,state,attempts,last_attempt)
    SELECT id,revision,$1,'running',1,now() FROM next
    ON CONFLICT(id) DO UPDATE SET state='running',revision=excluded.revision,lease=excluded.lease,
      indexed_at=CASE WHEN j.revision=excluded.revision THEN j.indexed_at END,
      source_hash=CASE WHEN j.revision=excluded.revision THEN j.source_hash END,error=null,
      attempts=CASE WHEN j.revision=excluded.revision AND j.state<>'ready' THEN j.attempts+1 ELSE 1 END,last_attempt=now()
    WHERE j.state<>'running' OR j.last_attempt<now()-interval '20 minutes' OR j.revision<>excluded.revision
    RETURNING id,revision,lease)
    SELECT o.id,o.revision,o.title,o.description,o.pdf,o.source_url,o.metadata->'research_specialisations' AS topics,
    (SELECT json_agg(json_build_object('name',t.name) ORDER BY t.kind,t.name) FROM opportunity_terms t JOIN opportunity_links l ON l.term_id=t.id WHERE l.notice_id=o.id) terms,
    c.lease,n.source_hash,n.state AS previous FROM claimed c JOIN opportunities o USING(id,revision) JOIN next n USING(id,revision)`,[lease,noticeId])).rows[0];
  if(!row)break;
  let failure='Worker or embedding failure';
  try{
   let bytes;
   if(row.previous==='ready'&&row.source_hash){

    failure='PDF refresh download failed';
    bytes=await fetchPdf(source(row));
    failure='Worker or embedding failure';
    if(digest(bytes)===row.source_hash){
     await q("UPDATE discovery.jobs SET state='ready',attempts=0,lease=null,retry_at=now()+interval '7 days' WHERE id=$1 AND lease=$2",[row.id,lease]);
     report.unchanged++;continue;
    }
   }
   const doc=await prepare(row,url=>bytes||fetchPdf(url),async ({body,hash})=>{
    if((await q('SELECT 1 FROM discovery.passages WHERE hash=$1',[hash])).rows.length)return;
    await q('INSERT INTO discovery.passages(hash,body,embedding) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[hash,body,JSON.stringify(await encode(body))]);
   });
   // A retry after an outage must not erase previously verified PDF text.
   // public_jobs only exposes a digest for the current notice revision.
   if(doc.error && row.source_hash && (!doc.digest || doc.digest===row.source_hash) &&
      (await q('SELECT 1 FROM discovery.parts WHERE id=$1 AND revision=$2 AND page>0 LIMIT 1',[row.id,row.revision])).rows.length){
    report.partial++;
    await q(`UPDATE discovery.jobs SET state='partial',lease=null,error=$3,
     retry_at=now()+interval '1 hour'*power(2,least(attempts,5)) WHERE id=$1 AND lease=$2`,[row.id,lease,doc.error]);
    continue;
   }
   const applied=(await q('SELECT discovery.ingest($1::text::jsonb) AS n',[JSON.stringify({model,documents:[doc]})])).rows[0].n;
   if(!applied)report.superseded++;
   else if(doc.error)report.partial++;
   else report.indexed++;
  }catch{
   report.failed++;
   await q(`UPDATE discovery.jobs SET state='failed',lease=null,error=$3,
    retry_at=now()+interval '1 hour'*power(2,least(attempts,5)) WHERE id=$1 AND lease=$2`,[row.id,lease,failure]);
  }
 }
 return report;
}
async function main(){
 const {DISCOVERY_MODEL_DIR:dir,DISCOVERY_DATABASE_URL:url,DISCOVERY_DATABASE_NAME:name}=process.env;
 if(!dir||!url||!name||new URL(url).hostname.includes('-pooler.')||new URL(url).port==='6543')throw Error('Direct worker connection required');
 const sql=postgres(url,{max:1,prepare:false,ssl:'verify-full',connect_timeout:10,connection:{statement_timeout:30000}});
 try{
  const session=await sql.reserve();
  try{
   const q=async(text,params=[])=>({rows:await session.unsafe(text,params)});
   if((await q('SELECT current_database() AS name')).rows[0].name!==name)throw Error('Unexpected database');
   let local;
   const encode=async(...args)=>{local??=await encoder(resolve(dir));return local(...args)};
   const {DISCOVERY_NOTICE_ID:id,DISCOVERY_MEDIA_DIR:media}=process.env;
   // A targeted rehearsal never sweeps unrelated due jobs or the metrics table.
   const result=await runBatch(q,encode,media===undefined?download:mediaReader(media),Number(process.argv[2]??3),id);
   console.log(JSON.stringify(result));
   if(result.failed)process.exitCode=1;
  }finally{session.release()}
 }finally{await sql.end({timeout:5})}
}
if(import.meta.url.endsWith('/run.mjs')&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const timer=setTimeout(()=>{console.error('Worker time limit reached');process.exit(1)},15*60*1000);
 try{await main()}catch{console.error('Indexing stopped. Check the direct database, local model and batch size.');process.exitCode=1}
 finally{clearTimeout(timer)}
}
