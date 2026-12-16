// Retain at most two public name lists per instance. The current database
// recomputes the digest on every request, including on a warm instance.
// Never reuse a listing, eligibility answer, campaign, query or page body.
import {visible} from './opportunities.js';
import {institutionQuery,uniqueInstitutions} from './seo.js';

const subjects=`SELECT t.id,t.name FROM opportunity_terms t WHERE t.kind='subject'
 AND EXISTS (SELECT FROM opportunity_links l JOIN opportunities o ON o.id=l.notice_id
 WHERE l.term_id=t.id AND ${visible}) ORDER BY lower(t.name),t.id`;
const closing=`SELECT id,title,kind,closes::text FROM opportunities o WHERE ${visible}
 AND state='published' AND kind NOT IN ('admit','merit')
 AND NOT (kind='exam' AND coalesce(metadata->>'exam_stage','application')<>'application')
 AND (opens IS NULL OR opens<=(now() AT TIME ZONE 'Asia/Kolkata')::date)
 AND closes BETWEEN (now() AT TIME ZONE 'Asia/Kolkata')::date
 AND (now() AT TIME ZONE 'Asia/Kolkata')::date+21 ORDER BY closes,publish_at DESC,id LIMIT 3`;
const shared=new Map();
export async function publicDirectory(q,detail,showSoon,cache=shared){
 const kind=detail?'institution':'subject';
 // Capture once. Another request may finish first, or use another database.
 const prior=cache.get(kind);
 const started=Date.now();
 const sql=`WITH directory AS MATERIALIZED (
  SELECT coalesce(jsonb_agg(jsonb_build_array(d.id,d.name)),'[]'::jsonb) AS entries
  FROM (${detail?institutionQuery:subjects}) d
 ), signed AS MATERIALIZED (
  SELECT entries,encode(sha256(convert_to(entries::text,'UTF8')),'hex') AS signature FROM directory
 )
 SELECT signature,CASE WHEN signature IS DISTINCT FROM $1::text THEN entries END AS entries,
 (SELECT live FROM appearance WHERE singleton=1) AS theme,
 (SELECT coalesce(jsonb_agg(document),'[]') FROM campaigns) AS ads,
 ${showSoon?`(SELECT coalesce(jsonb_agg(s),'[]') FROM (${closing}) s)`:"'[]'::jsonb"} AS soon,
 least(60,extract(epoch FROM (date_trunc('day',now() AT TIME ZONE 'Asia/Kolkata')+interval '1 day') AT TIME ZONE 'Asia/Kolkata'-now()),
 coalesce((SELECT extract(epoch FROM min(publish_at)-now()) FROM opportunities WHERE state='published' AND publish_at>now()),60)) AS ttl
 FROM signed`;
 const {rows:[common]}=await q(sql,[prior?.signature??null]);
 let terms;
 if(common.entries!==null){
  terms=common.entries.map(([id,name])=>({id,kind,name}));
  if(detail)terms=uniqueInstitutions(terms);
  if(terms.length<=2048 && Buffer.byteLength(JSON.stringify(terms))<=262144){
   cache.set(kind,{signature:common.signature,terms});
  }else cache.delete(kind);
 }else{
  if(!prior||common.signature!==prior.signature)throw Error('Directory mismatch');
  terms=prior.terms;
 }
 return {common,terms:detail?[]:terms,schools:detail?terms:[],started};
}
