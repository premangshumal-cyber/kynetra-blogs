import {parseIntent,assess,fuse} from './intent.js';
import {notices,scores} from './scores.js';
import {hasPageTopic,pageEvidence} from './pdf-evidence.js';
import {indexedPageCandidates,indexedPageEvidence} from './pdf-index.js';
import {ocrPageCandidates,ocrPageEvidence} from './pdf-ocr-index.js';
const positions=new Map(notices.map(([id,revision],i)=>[id,{revision,i}]));
export const ranking=Symbol('server-only notice ranks');
export function similarity(id,revision,topic){
 const pos=positions.get(id),values=scores.get(topic);
 return pos&&pos.revision===revision&&values?values[pos.i]/1e6:null;
}
// Recheck publication, revision, selected filters and exact titles on every request.
export async function discover(q,filters,scope){
 if(!filters.q||process.env.KYNETRA_DISCOVERY==='off')return;
 const p=parseIntent(filters.q);
 const indexedPages=indexedPageCandidates(p),ocrPages=ocrPageCandidates(p);
 const normalIntent=!!(p.mapped||p.kind||p.location||p.profile||p.academicClosing);
 if(!normalIntent&&!hasPageTopic(p)&&!indexedPages.size&&!ocrPages.size)return;
 const {params,where}=scope({...filters,q:'',subject:'',subject_name:''});
 const bind=v=>{params.push(v);return '$'+params.length};
 // A literal title can name a different category or state. Only relax inferred
 // conditions. Visibility, revisions and user-selected filters remain mandatory.
 const exact='lower(o.title)=lower('+bind(filters.q.trim())+'::text)';
 const inferred=[];
 if(p.kind)inferred.push('o.kind IN ('+p.kind.map(bind).join(',')+')');
 if(p.location)inferred.push('o.region='+bind(p.location));
 if(inferred.length)where.push('('+exact+' OR ('+inferred.join(' AND ')+'))');


 // Filter candidates first, then aggregate their linked terms once rather
 // than scanning identical joins separately for subjects and searchable names.
 // Keep the term ID order observed in the existing correlated projection on
 // both production and the isolated copy; a name/kind sort changes phrases.
 const {rows}=await q(`WITH candidates AS (
  SELECT o.id,o.title,${exact} AS exact_title,o.revision,o.kind,o.region,o.closes::text AS closes,
   o.metadata,o.description,o.source_url,o.pdf,left(o.extracted_text,4000) AS extracted_text
  FROM opportunities o WHERE ${where.join(' AND ')}
 ), candidate_terms AS (
  SELECT l.notice_id,
   array_agg(lower(t.name) ORDER BY t.id) FILTER (WHERE t.kind='subject') AS subjects,
   string_agg(t.name,' ' ORDER BY t.id) AS names
  FROM candidates c JOIN opportunity_links l ON l.notice_id=c.id
   JOIN opportunity_terms t ON t.id=l.term_id GROUP BY l.notice_id
 ) SELECT c.id,c.title,c.exact_title,c.revision,c.kind,c.region,c.closes,c.source_url,c.pdf,
  coalesce(t.subjects,ARRAY[]::text[]) AS subjects,
  concat_ws(' ',c.title,t.names,c.metadata->>'research_specialisations',c.metadata->>'exam_name',c.metadata->>'reference') AS core,
  concat_ws(E'\\n',c.description,c.extracted_text,c.metadata->'eligibility'->>'summary') AS context,
  ${p.profile?"c.metadata->'eligibility'":"NULL"} AS eligibility
 FROM candidates c LEFT JOIN candidate_terms t ON t.notice_id=c.id ORDER BY c.id`,params);
 let pageMatch=false;
 for(const row of rows){row.similarity=similarity(row.id,row.revision,p.mapped);const evidence=pageEvidence(row,p)||indexedPageEvidence(row,p,indexedPages)||ocrPageEvidence(row,p,ocrPages);if(evidence){Object.assign(row,evidence);pageMatch=true}}
 if(!normalIntent&&!pageMatch)return;
 const ranks=fuse(rows.map(row=>assess(row,p)).filter(Boolean));
 if(!ranks.length)return;
 if(p.academicClosing&&!filters.sort)filters.sort='closing';
 filters[ranking]=ranks;
 return {provider:'local',semantic:ranks.some(r=>r.semantic>0)};
}
