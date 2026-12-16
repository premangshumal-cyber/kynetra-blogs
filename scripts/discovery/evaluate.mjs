// Read-only evaluation. Exact catalogue labels are a proxy for relevance,
// never for eligibility. Compare all methods over identical open categories.
import {database} from '../../lib/database.js';
import {discover} from '../../lib/discovery/search.js';
import {concepts} from '../../lib/discovery/model.js';
import {listNotices,noticeFilters} from '../../lib/opportunities.js';
import {readFile} from 'node:fs/promises';
import {parseIntent} from '../../lib/discovery/intent.js';
import {pathToFileURL} from 'node:url';
export async function evaluate(q){
 const labels=(await q(`SELECT o.kind,lower(t.name) AS topic,array_agg(o.id::text) AS ids
 FROM opportunities o JOIN opportunity_links l ON o.id=l.notice_id JOIN opportunity_terms t ON l.term_id=t.id
 WHERE t.kind='subject' AND o.kind IN ('phd','project') AND o.state='published' AND o.publish_at<=now()
 AND (o.closes IS NULL OR o.closes>=(now() AT TIME ZONE 'Asia/Kolkata')::date)
 GROUP BY o.kind,lower(t.name) ORDER BY 1,2`)).rows;
 const cases=[];
 for(const {kind,topic,ids} of labels){
  if(!concepts.includes(topic))continue;
  const text=kind==='phd'?'PhD in '+topic:topic+' research projects',filters={kind,q:text};
  const keyword=(await listNotices(q,filters)).items;
  const semantic=(await q(`SELECT o.id, max(1-(b.embedding <=> t.embedding)) s FROM discovery.topics t,
   discovery.parts d JOIN discovery.passages b USING(hash) JOIN opportunities o USING(id,revision)
   WHERE t.topic=$1 AND o.kind=$2 AND o.state='published' AND o.publish_at<=now()
   AND (o.closes IS NULL OR o.closes>=(now() AT TIME ZONE 'Asia/Kolkata')::date)
   GROUP BY o.id ORDER BY s DESC,o.id LIMIT 5`,[topic,kind])).rows;
  if(!await discover(q,filters,noticeFilters))throw Error('Enable the isolated search index first');
  const hybrid=(await listNotices(q,filters)).items;
  function metrics(items){
   const top=items.slice(0,5),rank=top.findIndex(x=>ids.includes(x.id));
   return {rr:rank<0?0:1/(1+rank),recall:top.filter(x=>ids.includes(x.id)).length/ids.length};
  }
  cases.push({text,expected:ids,keyword:metrics(keyword),semantic:metrics(semantic),hybrid:metrics(hybrid)});
 }
 return cases;
}
// Keep free-form scenarios separate from the fixed, labelled subject benchmark.
export async function evaluateScenarios(q){
 const queries=JSON.parse(await readFile(new URL('../../docs/ai-search/scenarios.json',import.meta.url),'utf8'));
 const results=[];
 for(const {query} of queries){
  const filters={q:query,archive:parseIntent(query).archive?'1':''};
  const start=performance.now();
  const keyword=await listNotices(q,filters);
  const split=performance.now();
  if(!await discover(q,filters,noticeFilters))throw Error('Enable the isolated search index first');
  const hybrid=await listNotices(q,filters);
  results.push({query,keyword:keyword.total,hybrid:hybrid.total,milliseconds:Math.round(performance.now()-split),
   first:hybrid.items[0]?.id??null,keywordMs:Math.round(split-start),top:hybrid.items.slice(0,5).map(item=>item.id)});
 }
 return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.env.DISCOVERY_DATABASE_URL)throw Error('Set an isolated evaluation database');
 const db=database(process.env.DISCOVERY_DATABASE_URL);
 const run=process.argv.includes('--scenarios')?evaluateScenarios:evaluate;
 try{console.log(JSON.stringify(await run(db.query),null,2))}finally{await db.close()}
}
