// Local synthetic benchmark only. No external credentials, network or production records.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {discover} from '../lib/discovery/search.js';
import {noticeFilters} from '../lib/opportunities.js';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const pg=new PGlite();
try{
 await pg.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
 await pg.exec(`INSERT INTO opportunities(id,title,kind,region,description,source_url,state,publish_at,closes)
 SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'Geography fixture '||i,
 CASE i%4 WHEN 0 THEN 'phd' WHEN 1 THEN 'project' WHEN 2 THEN 'central' ELSE 'state' END,
 CASE i%2 WHEN 0 THEN 'Delhi' ELSE 'West Bengal' END,'Synthetic geography description','https://example.edu/sample.pdf','published','2000-01-01',CASE WHEN i<=123 THEN '2099-01-01'::date ELSE '2000-01-01'::date END FROM generate_series(1,299) i;
 INSERT INTO opportunity_terms(kind,name) SELECT CASE WHEN i%4=0 THEN 'institution' ELSE 'subject' END,'Fixture '||i FROM generate_series(1,480) i;
 INSERT INTO opportunity_links(notice_id,term_id) SELECT o.id,((i*17+step_n*13)%480)+1 FROM opportunities o CROSS JOIN LATERAL (SELECT right(o.id::text,12)::int AS i) n CROSS JOIN generate_series(1,6) step_n;`);
 const pct=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.ceil(v.length*p)-1];
 for(const f of [{q:'geography'},{q:'geography',archive:'1'},{q:'PhD in Geography',region:'Delhi'}]){
  let grouped,params;
  await discover(async(s,p)=>{grouped=s;params=p;return {rows:[]}},f,noticeFilters);
  const start=grouped.indexOf('FROM opportunities o WHERE '),end=grouped.indexOf('\n ), candidate_terms');
  const where=grouped.slice(start+('FROM opportunities o WHERE ').length,end);
  const exact=grouped.match(/SELECT o.id,o.title,(.*?) AS exact_title/)[1];
  const baseline=`SELECT o.id,o.title,${exact} AS exact_title,o.revision,o.kind,o.region,o.closes::text,
 ARRAY(SELECT lower(t.name) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE t.kind='subject' AND l.notice_id=o.id ORDER BY t.kind,t.name,t.id) AS subjects,
 concat_ws(' ',o.title,(SELECT string_agg(t.name,' ' ORDER BY t.kind,t.name,t.id) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE l.notice_id=o.id),o.metadata->>'research_specialisations',o.metadata->>'exam_name',o.metadata->>'reference') AS core,
 concat_ws(E'\\n',o.description,left(o.extracted_text,4000),o.metadata->'eligibility'->>'summary') AS context,NULL AS eligibility FROM opportunities o WHERE ${where} ORDER BY o.id`;
  const a=(await pg.query(baseline,params)).rows,b=(await pg.query(grouped,params)).rows;assert.deepEqual(a,b);
  const times={baseline:[],grouped:[]};
  for(let i=0;i<30;i++)for(const name of i%2?['grouped','baseline']:['baseline','grouped']){const t=performance.now();await pg.query(name==='baseline'?baseline:grouped,params);times[name].push(performance.now()-t)}
  console.log(JSON.stringify({query:f,rows:a.length,repeats:30,baseline:{p50:pct(times.baseline,.5),p95:pct(times.baseline,.95)},grouped:{p50:pct(times.grouped,.5),p95:pct(times.grouped,.95)}}));
 }
}finally{await pg.close()}
