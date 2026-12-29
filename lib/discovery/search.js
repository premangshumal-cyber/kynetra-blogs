import {parseIntent,assess,fuse} from './intent.js';
import {notices,scores} from './scores.js';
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
 if(!p.mapped&&!p.kind&&!p.location&&!p.profile&&!p.academicClosing)return;
 const {params,where}=scope({...filters,q:'',subject:'',subject_name:''});
 const bind=v=>{params.push(v);return '$'+params.length};
 // A literal title can name a different category or state. Only relax inferred
 // conditions. Visibility, revisions and user-selected filters remain mandatory.
 const exact='lower(o.title)=lower('+bind(filters.q.trim())+'::text)';
 const inferred=[];
 if(p.kind)inferred.push('o.kind IN ('+p.kind.map(bind).join(',')+')');
 if(p.location)inferred.push('o.region='+bind(p.location));
 if(inferred.length)where.push('('+exact+' OR ('+inferred.join(' AND ')+'))');


 const {rows}=await q(` SELECT o.id,o.title,${exact} AS exact_title,o.revision,o.kind,o.region,o.closes::text,
  ARRAY(SELECT lower(t.name) FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id
    WHERE t.kind='subject' AND l.notice_id=o.id) AS subjects,
  concat_ws(' ',o.title,(SELECT string_agg(t.name,' ') FROM opportunity_terms t JOIN opportunity_links l ON t.id=l.term_id WHERE l.notice_id=o.id),
   o.metadata->>'research_specialisations',o.metadata->>'exam_name',o.metadata->>'reference') AS core,
  concat_ws(E'\\n',o.description,left(o.extracted_text,4000),o.metadata->'eligibility'->>'summary') AS context,
  ${p.profile?"o.metadata->'eligibility'":"NULL"} AS eligibility
 FROM opportunities o WHERE ${where.join(' AND ')} ORDER BY o.id`,params);
 for(const row of rows)row.similarity=similarity(row.id,row.revision,p.mapped);
 const ranks=fuse(rows.map(row=>assess(row,p)).filter(Boolean));
 if(!ranks.length)return;
 if(p.academicClosing&&!filters.sort)filters.sort='closing';
 filters[ranking]=ranks;
 return {provider:'local',semantic:ranks.some(r=>r.semantic>0)};
}
