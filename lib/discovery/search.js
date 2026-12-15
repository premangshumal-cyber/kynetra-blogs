import {parseIntent,assess,fuse} from './intent.js';
import {tsExpression} from '../search-vocabulary.js';
import {model} from './model.js';

// Never accept a client-supplied rank list, even on internal routes.
export const ranking=Symbol('server-only notice ranks');
export async function discover(q,filters,scope,analytics=false){
 if(!filters.q||process.env.KYNETRA_DISCOVERY==='off')return;
 const p=parseIntent(filters.q);
 const config=(await q('SELECT enabled,model FROM discovery.settings WHERE singleton')).rows[0];
 if(!config?.enabled||config.model!==model)return;
 const {params,where}=scope({...filters,q:'',subject:'',subject_name:''});
 const bind=v=>{params.push(v);return '$'+params.length};
 // A literal title can name a different category or state. Only relax inferred
 // conditions. Visibility, revisions and user-selected filters remain mandatory.
 const exact='lower(o.title)=lower('+bind(filters.q.trim())+'::text)';
 const inferred=[];
 if(p.kind)inferred.push('o.kind IN ('+p.kind.map(bind).join(',')+')');
 if(p.location)inferred.push('o.region='+bind(p.location));
 if(inferred.length)where.push('('+exact+' OR ('+inferred.join(' AND ')+'))');
 const topic=bind(p.mapped||'');
 const phrase=p.groups.map(g=>tsExpression(g.aliases.slice(0,5))).filter(Boolean).map(s=>'('+s+')').join(' & ');
 const term=bind(phrase);
 // Exact cosine at this catalogue size. Only the best text hit per notice
 // can contribute an excerpt. Similarity alone can never generate a quote.
 const candidates=await q(`WITH candidates AS MATERIALIZED (
 SELECT o.id,o.title,${exact} AS exact_title,o.revision,o.kind,o.region,o.closes::text,
  ARRAY(SELECT lower(t.name) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id
    WHERE t.kind='subject' AND l.notice_id=o.id) AS subjects,
  concat_ws(' ',o.title,(SELECT string_agg(t.name,' ') FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE l.notice_id=o.id),
   o.metadata->>'research_specialisations',o.metadata->>'exam_name',o.metadata->>'reference') AS core,
  concat_ws(E'\\n',o.description,left(o.extracted_text,4000),o.metadata->'eligibility'->>'summary') AS context,
  ${p.profile?"o.metadata->'eligibility'":"NULL"} AS eligibility
 FROM opportunities o WHERE ${where.join(' AND ')}),
 query AS (SELECT to_tsquery('simple',nullif(${term},'')) AS ts,
 (SELECT embedding FROM discovery.topics WHERE topic=${topic}) AS vec),
 hits AS (
 SELECT DISTINCT ON (d.id) d.id,d.page,
 ts_headline('simple',b.body,query.ts,'MaxWords=18, MinWords=8, StartSel=[, StopSel=]') AS snippet
 FROM query,discovery.passages b JOIN discovery.parts d USING(hash)
 JOIN candidates c ON c.id=d.id AND c.revision=d.revision
 WHERE d.page>0 AND b.terms @@ query.ts
 ORDER BY d.id,ts_rank_cd(b.terms,query.ts) DESC,d.ordinal),
 scores AS (
 SELECT d.id, max(1-(b.embedding <=> query.vec)) AS similarity
 FROM query,discovery.parts d JOIN discovery.passages b USING(hash)
 JOIN candidates c ON c.id=d.id AND c.revision=d.revision
 WHERE query.vec IS NOT NULL GROUP BY d.id)
 SELECT c.*,s.similarity,h.page,left(h.snippet,220) snippet FROM candidates c
 LEFT JOIN scores s USING(id) LEFT JOIN hits h USING(id) ORDER BY c.id`,params);
 const ranks=fuse(candidates.rows.map(row=>assess(row,p)).filter(Boolean));
 if(analytics&&p.mapped&&!p.profile){
  // Count only allowlisted topics. Do not retain arbitrary queries or IPs.
  await q(`INSERT INTO discovery.metrics AS m(day,topic,hits,empty)
   VALUES((now() AT TIME ZONE 'UTC')::date,$1,1,$2)
   ON CONFLICT(day,topic) DO UPDATE SET hits=m.hits+1,empty=m.empty+excluded.empty`,
   [p.mapped,ranks.length?0:1]).catch(()=>{});
 }
 if(p.academicClosing&&!filters.sort)filters.sort='closing';
 filters[ranking]=ranks;
 return {semantic:candidates.rows.some(r=>r.similarity!=null)};
}
