// Operator-run only. There is no web endpoint that accepts a download URL.
import {database} from '../../lib/database.js';
import {model} from '../../lib/discovery/model.js';
import {prepare,encoder,concepts,digest} from './prepare.mjs';
import {download} from './download.mjs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export async function runBatch(q,encode,fetchPdf,max=3){
 const cached=new Set((await q('SELECT topic FROM discovery.topics')).rows.map(r=>r.topic));
 for(const topic of concepts)if(!cached.has(topic))await q('INSERT INTO discovery.topics VALUES($1,$2) ON CONFLICT DO NOTHING',[topic,JSON.stringify(await encode(topic,true))]);
 await q("DELETE FROM discovery.metrics WHERE day<(now() AT TIME ZONE 'UTC')::date-29");
 for(let i=0;i<max;i++){
  const lease=randomUUID();
  const row=(await q(`WITH next AS (
    SELECT * FROM discovery.public_jobs
    WHERE (state='pending' OR (state IN ('partial','failed') AND attempts<3 AND retry_at<=now())
    OR (state='running' AND last_attempt<now()-interval '20 minutes') OR (state='ready' AND has_pdf AND retry_at<=now()))
    ORDER BY (publication='published' AND (closes IS NULL OR closes>=current_date)) DESC, (state='pending') DESC,publish_at DESC,closes,id LIMIT 1
   ), claimed AS (
    INSERT INTO discovery.jobs AS j(id,revision,lease,state,attempts,last_attempt)
    SELECT id,revision,$1,'running',1,now() FROM next
    ON CONFLICT(id) DO UPDATE SET state='running',revision=excluded.revision,lease=excluded.lease,
      attempts=CASE WHEN j.revision=excluded.revision THEN j.attempts+1 ELSE 1 END,last_attempt=now()
    WHERE j.state<>'running' OR j.last_attempt<now()-interval '20 minutes' OR j.revision<>excluded.revision
    RETURNING id,revision,lease)
    SELECT o.id,o.revision,o.title,o.description,o.pdf,o.source_url,o.metadata->'research_specialisations' AS topics,
    (SELECT json_agg(json_build_object('name',t.name)) FROM opportunity_terms t JOIN opportunity_links l ON l.term_id=t.id WHERE l.notice_id=o.id) terms,
    c.lease,n.source_hash,n.state AS previous FROM claimed c JOIN opportunities o USING(id,revision) JOIN next n USING(id,revision)`,[lease])).rows[0];
  if(!row)break;
  try{
   let bytes;
   if(row.previous==='ready'&&row.source_hash){
    const {source}=await import('./prepare.mjs');
    bytes=await fetchPdf(source(row));
    if(digest(bytes)===row.source_hash){
     await q("UPDATE discovery.jobs SET state='ready',attempts=0,lease=null,retry_at=now()+interval '7 days' WHERE id=$1 AND lease=$2",[row.id,lease]);
     continue;
    }
   }
   const doc=await prepare(row,url=>bytes||fetchPdf(url),async ({body,hash})=>{
    if((await q('SELECT 1 FROM discovery.passages WHERE hash=$1',[hash])).rows.length)return;
    await q('INSERT INTO discovery.passages(hash,body,embedding) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[hash,body,JSON.stringify(await encode(body))]);
   });
   await q('SELECT discovery.ingest($1::text::jsonb)',[JSON.stringify({model,documents:[doc]})]);
   console.log(row.id,doc.error||'indexed',doc.parts.length);
  }catch{
   await q(`UPDATE discovery.jobs SET state='failed',lease=null,error='Worker or embedding failure',
    retry_at=now()+interval '1 hour'*power(2,least(attempts,5)) WHERE id=$1 AND lease=$2`,[row.id,lease]);
  }
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {DISCOVERY_MODEL_DIR:dir,DISCOVERY_DATABASE_URL:url,DISCOVERY_DATABASE_NAME:name}=process.env;
 if(!dir||!url||!name)throw Error('Set the dedicated worker database and local model directory');
 const db=database(url);
 try{
  const config=(await db.query('SELECT current_database() AS name,model FROM discovery.settings')).rows[0];
  if(config.model!==model||config.name!==name)throw Error('Unexpected database or model');
  const encode=await encoder(resolve(dir));
  const max=Math.max(1,Math.min(10,Number.parseInt(process.argv[2],10)||3));
  await runBatch(db.query,encode,download,max);
 }finally{await db.close()}
}
