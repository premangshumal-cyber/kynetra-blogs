import {model} from './model.js';
import {problem} from '../repository.js';
export async function manageSearch(db,body){
 const q=db.query;
 const op=body.operation;
 if(op==='toggle'&&typeof body.enabled==='boolean'){
  await q('UPDATE discovery.settings SET enabled=$1 WHERE singleton',[body.enabled]);
 }else if(['one','retry','batch'].includes(op)){
  if(op==='one'&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(body.id||''))throw problem(400,'Enter the notice UUID.');
  const filter=op==='one'?'id=$1':op==='retry'?"state IN ('partial','failed')":"state='pending'";
  await q(`INSERT INTO discovery.jobs AS j(id,revision)
   SELECT id,revision FROM discovery.public_jobs WHERE ${filter} AND state<>'running'
   ORDER BY (publication='published' AND (closes IS NULL OR closes>=current_date)) DESC,publish_at DESC LIMIT 10
   ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,
   indexed_at=CASE WHEN j.revision=excluded.revision THEN j.indexed_at END,
   source_hash=CASE WHEN j.revision=excluded.revision THEN j.source_hash END,state='pending',retry_at=now(),attempts=0,error=null,lease=null
   WHERE j.state<>'running' OR j.revision<>excluded.revision`,op==='one'?[body.id]:[]);
 }else if(op!=='status')throw problem(400,'Unknown search operation.');
 const status=(await q(`SELECT (SELECT enabled FROM discovery.settings) enabled,(SELECT model FROM discovery.settings) model,
  count(*) FILTER(WHERE state='ready' AND has_pdf AND retry_at<=now())::int refresh_due,
  (SELECT CASE WHEN day=(now() AT TIME ZONE 'UTC')::date THEN 240-seconds ELSE 240 END
    FROM discovery.worker_budget WHERE singleton) seconds_left,
  (SELECT until_at>now() FROM discovery.worker_budget WHERE singleton) reserved,
  count(*)::int searchable,count(indexed_at)::int indexed,count(*) FILTER(WHERE has_pdf)::int pdf,
  count(*) FILTER(WHERE has_pdf AND state='ready' AND source_hash IS NOT NULL)::int complete,
  count(*) FILTER(WHERE state='ready')::int ready,
  count(*) FILTER(WHERE state='running' AND last_attempt<now()-interval '20 minutes')::int stale,
  count(*) FILTER(WHERE has_pdf AND NOT EXISTS (SELECT 1 FROM discovery.parts d WHERE d.id=p.id AND d.revision=p.revision AND d.page>0))::int missing,
  count(*) FILTER(WHERE state='partial')::int partial,count(*) FILTER(WHERE state='pending')::int pending,
  count(*) FILTER(WHERE state='running')::int running,count(*) FILTER(WHERE state='failed')::int failed,
  (SELECT count(*)::int FROM discovery.parts d JOIN discovery.public_jobs p USING(id,revision)) chunks,
  (SELECT count(*)::int FROM discovery.topics) topics,
  max(last_attempt) attempted,max(indexed_at) indexed_at FROM discovery.public_jobs p`)).rows[0];
 const topics=(await q(`SELECT topic,sum(hits)::int searches,sum(empty)::int empty FROM discovery.metrics
  WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY topic ORDER BY searches DESC LIMIT 10`)).rows;
 const issues=(await q(`SELECT j.id,o.title,j.error FROM discovery.public_jobs j JOIN opportunities o USING(id)
  WHERE j.state IN ('failed','partial') ORDER BY j.last_attempt DESC LIMIT 10`)).rows;
 status.reader=status.model===model&&!!status.enabled&&process.env.KYNETRA_DISCOVERY!=='off';
 return {status,topics,issues};
}
