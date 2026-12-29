import {ranking as discovered} from './discovery/search.js';
export const recruitmentGroups={central:{upsc:'UPSC',ssc:'SSC',railways:'Railways',banking:'Banking & insurance',defence:'Defence & security',teaching:'Teaching',scientific:'Scientific & technical',medical:'Health & medical',administrative:'Administrative & clerical',apprentice:'Apprenticeships & internships',other:'Other jobs'},state:{psc:'State PSC',ssc:'State SSC / recruitment boards',police:'Police & security',teaching:'Teaching',health:'Health & medical',technical:'Technical & scientific',clerical:'Clerical & administrative',apprentice:'Apprenticeships',other:'Other jobs'}};
export const recruitmentPatterns={central:{upsc:'upsc|union public service commission',ssc:'ssc|staff selection commission',railways:'railways?|rrb|rrc',banking:'bank|ibps|insurance|lic',defence:'defence|naval|navy|army|air force|security|nda|cds',teaching:'teacher|teaching|professor|lecturer',scientific:'scientist|engineer|technical|researcher|jto|je',medical:'medical|nurse|health|doctor',administrative:'manager|assistant|clerk|ldc|mts|translator|stenographer|administrative|accountant',apprentice:'apprentice|internship'},state:{psc:'psc|public service commission',ssc:'ssc|dsssb|subordinate services|selection board|recruitment board',police:'police|sub inspector|constable|security',teaching:'teacher|teaching|professor|lecturer',health:'medical|nurse|health|microbiologist|ayush|doctor',technical:'engineer|scientist|technical|lineman',clerical:'clerk|stenographer|administrative|grade iv|multi-tasking|supervisor|assistant|non-teaching',apprentice:'apprentice|internship'}};
import {randomUUID} from 'node:crypto';
import {problem} from './repository.js';
import {kinds,regions,termKinds} from './academic.js';
import {validateEligibility,examGroups,applicationKinds} from './eligibility.js';
import {canonicalSubject} from './subject-aliases.js';
import {searchPlan,tsExpression} from './search-vocabulary.js';
import {safeNoticeUrl} from './notice-actions.js';

export const visible = "o.state IN ('published','archived') AND o.publish_at<=now()";
const today = "(now() AT TIME ZONE 'Asia/Kolkata')::date";
const closed = "(o.state='archived' OR o.closes<"+today+")";
const status = "CASE WHEN o.state IN ('draft','deleted') THEN o.state WHEN o.publish_at>now() THEN 'scheduled' WHEN "+closed+" THEN 'archived' WHEN o.opens>"+today+" THEN 'upcoming' ELSE 'open' END";
const termsFor = "(SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'kind',t.kind,'name',t.name) ORDER BY t.kind,t.name),'[]') FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id) AS terms";
const summary = "o.id,o.title,o.kind,o.region,o.opens::text,o.closes::text,o.publish_at,o.state,o.revision,o.updated_at,"+status+" AS status";
const searchVector = value=>"to_tsvector('simple',regexp_replace(lower(replace("+value+",'&',' and ')),'[^[:alnum:]]+',' ','g'))";
const searchNames="coalesce((SELECT string_agg(t.name,' ' ORDER BY t.kind,t.name) FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id),'')";
const searchCore=searchVector("o.title||' '||"+searchNames+"||' '||coalesce(o.metadata->>'research_specialisations','')||' '||coalesce(o.metadata->>'exam_name','')||' '||coalesce(o.metadata->>'reference','')");
const searchContext=searchVector("o.description");
const searchDocument="to_tsvector('simple',o.extracted_text)";
const searchTitle=searchVector("o.title||' '||"+searchNames);
function searchConditions(raw,bind,ranking=true){
 const plan=searchPlan(raw);
 if(!plan.groups.length)return {match:"TRUE",rank:"0",label:"''"};
 const predicate=(vector,terms)=>terms.length?vector+" @@ to_tsquery('simple',"+bind(tsExpression(terms))+")":"FALSE";
 const allDirect=[],allAlias=[],allText=[],allMatches=[],titleDirect=[],closeMatches=[],coreMatches=[];
 for(const g of plan.groups){
  const a=predicate(searchCore,g.aliases),d=ranking?predicate(searchCore,[g.literal]):a;
  const context=predicate(searchContext,g.aliases.filter(t=>t.length>=3));
  const doc=predicate(searchDocument,g.aliases.filter(t=>t.length>=3&&!["the","and","for"].includes(t)));
  const related=predicate(searchCore,g.related);
  const contextualRelated=predicate(searchContext,g.related.filter(t=>t.length>=5));
  allDirect.push(d);allAlias.push(a);allText.push("("+a+" OR "+context+" OR "+doc+")");
  allMatches.push("("+a+" OR "+context+" OR "+doc+" OR "+related+" OR "+contextualRelated+")");
  if(ranking){titleDirect.push(predicate(searchTitle,[g.literal]));closeMatches.push('('+a+' OR '+predicate(searchCore,g.close||[])+')');coreMatches.push('('+a+' OR '+related+')');}
 }
 const and=values=>"("+values.join(" AND ")+")";
 const direct=and(allDirect),alias=and(allAlias),full=and(allText),title=and(titleDirect),match=and(allMatches);
 if(!ranking)return {match,rank:'0',label:"''"};
 const phrase=predicate(searchVector("o.title"),[plan.query]);
 return {match,rank:"(CASE WHEN "+direct+" THEN 400 WHEN "+alias+" THEN 300 WHEN "+full+" THEN 200 ELSE 100 END + CASE WHEN "+and(closeMatches)+" THEN 40 WHEN "+and(coreMatches)+" THEN 15 ELSE 0 END + CASE WHEN "+phrase+" THEN 50 WHEN "+title+" THEN 20 ELSE 0 END)",label:"CASE WHEN "+direct+" THEN 'direct' WHEN "+alias+" THEN 'alias' WHEN "+full+" THEN 'text' ELSE 'related' END"};
}
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const bad = msg=>{throw problem(400,msg)};
function str(value,max){if(value==null)return '';if(typeof value!=='string'||value.length>max)bad('Text exceeds its field limit.');return value.trim()}
function day(value){
 if(!value)return null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)bad('Enter a valid calendar date.');
 return value;
}
export async function termList(q,publicOnly=false){
 const used=publicOnly?' WHERE EXISTS (SELECT 1 FROM opportunity_links l JOIN opportunities o ON o.id=l.notice_id WHERE l.term_id=t.id AND '+visible+')':'';
 return (await q('SELECT t.id,t.kind,t.name FROM opportunity_terms t'+used+' ORDER BY t.kind,lower(t.name),t.id')).rows;
}
export function noticeFilters(filters={},user=null,ranking=true){
 const where=[],params=[];
 const bind=v=>{params.push(v);return '$'+params.length};
 if(!user){
  where.push(visible);
  where.push(filters.archive==='1'?closed:['admit','merit'].includes(filters.kind)?"o.state IN ('published','archived')":"o.state='published' AND (o.closes IS NULL OR o.closes>="+today+")");
 }else if(user.role==='author')where.push('o.owner_id='+bind(user.id));
 if(user&&filters.omit_deleted)where.push("o.state<>'deleted'");
 if(user&&filters.status){if(!['draft','published','scheduled','archived'].includes(filters.status))bad('Unknown status.');where.push(filters.status==='published'?"o.state='published' AND o.publish_at<=now()":'('+status+')='+bind(filters.status))}
 if(filters.kind){if(!Object.hasOwn(kinds,filters.kind))bad('Unknown notification type.');where.push('o.kind='+bind(filters.kind))}
 if(user&&['reviewed','pending'].includes(filters.eligibility)){where.push("o.kind IN ('phd','project','central','state','exam')");const reviewed="(coalesce(o.metadata->'eligibility'->>'verified','false')='true' AND coalesce(o.metadata->'eligibility'->>'complete','false')='true')";where.push(filters.eligibility==='reviewed'?reviewed:'NOT '+reviewed)}
 if(filters.exam_group){if(!Object.hasOwn(examGroups,filters.exam_group))bad('Unknown exam group.');where.push("o.metadata->>'exam_group'="+bind(filters.exam_group))}
 if(filters.recruitment_group){
  const groups=recruitmentGroups[filters.kind],patterns=recruitmentPatterns[filters.kind];
  if(!groups||!Object.hasOwn(groups,filters.recruitment_group))bad('Unknown recruitment category.');
  const pattern=filters.recruitment_group==='other'?Object.values(patterns).join('|'):patterns[filters.recruitment_group];
  const match="concat_ws(' ',o.title,o.metadata->>'exam_name') ~* "+bind('\\m('+pattern+')\\M');
  where.push(filters.recruitment_group==='other'?'NOT ('+match+')':match);
 }
 if(filters.region)where.push('o.region='+bind(str(filters.region,85)));
 for(const kind of termKinds){
  if(!filters[kind])continue;
  if(!user&&kind==='subject'&&filters[kind]==='others'){
   where.push("(EXISTS(SELECT 1 FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='subject' AND lower(t.name)='others') OR NOT EXISTS(SELECT 1 FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='subject'))");
  }else where.push('EXISTS(SELECT 1 FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=o.id AND t.kind='+bind(kind)+' AND t.id='+bind(Number(filters[kind])||0)+')');
 }
 let search=null;
 if(!user&&filters[discovered]){
  const ranks=bind(JSON.stringify(filters[discovered].map(({id,revision,score})=>({id,revision,score}))));
  const matches='jsonb_to_recordset('+ranks+'::text::jsonb) AS r(id uuid,revision int,score double precision) WHERE r.id=o.id AND r.revision=o.revision';
  where.push('EXISTS(SELECT 1 FROM '+matches+')');
  search={rank:'(SELECT score FROM '+matches+')',label:"'discovery'"};
 }else if(filters.q){search=searchConditions(str(filters.q,250),bind,ranking);where.push(search.match);}
 return {where,params,search};
}
export async function subjectCounts(q,filters={}){
 const {where,params}=noticeFilters({...filters,subject:'',subject_name:''},null,false);
 const rows=(await q("WITH matched AS (SELECT o.id FROM opportunities o WHERE "+where.join(' AND ')+") SELECT NULL::text AS name,count(*)::int AS total FROM matched UNION ALL SELECT coalesce(t.name,'Others') AS name,count(DISTINCT m.id)::int AS total FROM matched m LEFT JOIN (opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id AND t.kind='subject') ON l.notice_id=m.id GROUP BY coalesce(t.name,'Others')",params)).rows;
 return {total:Number(rows.find(r=>r.name===null)?.total||0),counts:Object.fromEntries(rows.filter(r=>r.name!==null).map(r=>[r.name,Number(r.total)]))};
}
// Match the default public ordering without transferring a full page of cards.
export async function relatedNotices(q,n){
 const {where,params}=noticeFilters({kind:n.kind,region:n.kind==='state'?n.region:''});
 params.push(n.id);
 const sql=`SELECT o.id,o.title,
  (SELECT coalesce(jsonb_agg(jsonb_build_object('kind',t.kind,'name',t.name) ORDER BY t.name),'[]')
   FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id
   WHERE l.notice_id=o.id AND t.kind='institution') AS terms
  FROM opportunities o WHERE ${where.join(' AND ')} AND o.id<>$${params.length}
  ORDER BY o.closes ASC NULLS LAST,o.publish_at DESC,o.id LIMIT 3`;
 return (await q(sql,params)).rows;
}
export async function listNotices(q,filters={},user=null){
 const {where,params,search}=noticeFilters(filters,user);
 const page=Math.min(10000,Math.max(1,parseInt(filters.page,10)||1)),size=24;
 // Order the complete filtered set before pagination. Keep default search relevance.
 const newest=filters.sort==='newest'||(filters.archive==='1'&&filters.sort!=='closing');
 const order=user?'o.updated_at DESC':newest?'o.publish_at DESC':'o.closes ASC NULLS LAST,o.publish_at DESC';
 const rank=search&&search.rank!=='0'?search.rank+' DESC':'';
 const explicit=!user&&['newest','closing'].includes(filters.sort);
 const ordering=(explicit?[order,rank]:[rank,order]).filter(Boolean).join(', ');
 const rows=(await q('SELECT '+summary+",o.source_url,o.pdf,o.metadata->>'application' AS application_url,o.metadata->>'exam_group' AS exam_group,o.metadata->>'exam_name' AS exam_name,o.metadata->>'exam_stage' AS exam_stage,(coalesce(o.metadata->'eligibility'->>'verified','false')='true' AND coalesce(o.metadata->'eligibility'->>'complete','false')='true') AS eligibility_reviewed,"+termsFor+(search?', '+search.label+' AS search_match, count(*) OVER() AS search_total':'')+' FROM opportunities o '+(where.length?'WHERE '+where.join(' AND '):'')+' ORDER BY '+ordering+',o.id LIMIT '+(size+1)+' OFFSET '+((page-1)*size),params)).rows;
 if(!user&&filters[discovered]){
  const details=new Map(filters[discovered].map(r=>[r.id,r]));
  for(const row of rows)row.discovery=details.get(row.id);
 }
 return {items:rows.slice(0,size),more:rows.length>size,page,...(search?{total:Number(rows[0]?.search_total||0)}:{})};
}
export async function getNotice(q,id,user=null){
 if(!uuid.test(id))throw problem(404,'Notification unavailable.');
 const params=[id],rules=['o.id=$1'];
 if(!user)rules.push(visible);
 if(user?.role==='author'){params.push(user.id);rules.push('o.owner_id=$2')}
 const row=(await q('SELECT '+summary+',o.description,o.pdf,o.source_url,o.metadata,'+(user?'o.extracted_text,':'')+termsFor+' FROM opportunities o WHERE '+rules.join(' AND '),params)).rows[0];
 if(!row)throw problem(404,'Notification unavailable.');
 return row;
}
export async function saveNotice(q,input,user){
 const title=str(input.title,240),kind=input.kind,region=str(input.region,85);
 if(!title||!Object.hasOwn(kinds,kind))bad('Enter a title and notification type.');
 if((region&&!regions.includes(region))||(kind==='state'&&!region))bad('Choose an Indian state or union territory.');
 const state=input.state||'draft',description=str(input.description,30000),source=str(input.source_url,2500),pdf=str(input.pdf,2500);
 if(!['draft','published','archived','deleted'].includes(state))bad('Unknown publication state.');
 if(source){let u;try{u=new URL(source)}catch{bad('Enter a valid official URL.')}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)bad('Enter an HTTP or HTTPS official URL.')}
 const id=input.id||randomUUID();if(!uuid.test(id))bad('Invalid notification ID.');
 const old=(await q('SELECT owner_id,state,revision,publish_at,metadata,source_url,pdf,description,kind,opens::text,closes::text FROM opportunities WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(user.role==='author'&&(state!=='draft'||old&&(old.owner_id!==user.id||old.state!=='draft')))throw problem(403,'Authors may edit their own drafts.');
 if(state==='deleted'&&user.role!=='administrator')throw problem(403,'Administrator access required to delete.');
 if((old?.revision||0)!==(input.revision??0))throw problem(409,'Notification changed. Reload it before saving.');
 // Legacy imports occasionally stored an external URL instead of a verified
 // object identifier. An unrelated edit may preserve the exact existing URL,
 // but cannot introduce or change it, or pass it as a verified local object.
 const legacyPdf=!!pdf&&pdf===old?.pdf&&!!safeNoticeUrl(pdf)&&!/^[a-f0-9]{64}\.pdf$/.test(pdf);
 if(pdf&&!legacyPdf&&!/^[a-f0-9]{64}\.pdf$/.test(pdf))bad('Invalid PDF identifier.');
 if(state==='published'&&(!description||(!source&&(!pdf||legacyPdf))))bad('Publishing requires a description and official source or PDF.');
 if(pdf&&!legacyPdf){
  if(!(await q('SELECT 1 FROM verified_documents WHERE id=$1',[pdf])).rows.length)bad('Finish uploading and verifying the official PDF first.');
  if(user.role==='author'&&!(await q('SELECT 1 FROM asset_grants WHERE asset_id=$1 AND user_id=$2',[pdf,user.id])).rows.length)throw problem(403,'PDF is outside this workspace.');
 }
 const opens=day(input.opens),closes=day(input.closes);
 if(opens&&closes&&opens>closes)bad('Closing date must follow the opening date.');
 const publication=input.publish_at||old?.publish_at||(state==='published'?new Date():null);
 if(publication&&!Number.isFinite(new Date(publication).getTime()))bad('Invalid publication time.');
 if(state==='archived'&&(!old?.publish_at||new Date(old.publish_at)>new Date()))bad('Only a released notification can be archived.');
 const extracted=str(input.extracted_text,200000);
 const fields=[title,kind,region,description,source,pdf,extracted,opens,closes,publication?new Date(publication).toISOString():null,state];
 if(old)await q('UPDATE opportunities SET (title,kind,region,description,source_url,pdf,extracted_text,opens,closes,publish_at,state)=($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11),revision=revision+1,updated_at=now() WHERE id=$12',[...fields,id]);
 else await q('INSERT INTO opportunities(title,kind,region,description,source_url,pdf,extracted_text,opens,closes,publish_at,state,id,owner_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',[...fields,id,user.id]);
 let reviewedSubjects=[];
 if(input.metadata!==undefined||old?.metadata?.eligibility){
  const m=input.metadata??old?.metadata??{},extra={title:str(m.title,240),description:str(m.description,350),reference:str(m.reference,150),application:str(m.application,2500),amendment:str(m.amendment,2500),verified:day(m.verified),other_subjects:str(m.other_subjects,1000),exam_group:str(m.exam_group,20),exam_name:str(m.exam_name,160),exam_stage:str(m.exam_stage,20)};
  const topics=m.research_specialisations??old?.metadata?.research_specialisations??[];
  if(!Array.isArray(topics)||topics.length>80)bad('Use no more than 80 research specialisations.');
  extra.research_specialisations=[...new Set(topics.map(v=>str(v,160)).filter(Boolean))];
  if(old?.metadata?.eligibility_review)extra.eligibility_review=old.metadata.eligibility_review;
  if(extra.exam_stage&&!['application','schedule','information','answer-key','scorecard'].includes(extra.exam_stage))bad('Choose a supported examination notice stage.');
  if(extra.exam_group&&!Object.hasOwn(examGroups,extra.exam_group))bad('Choose a supported examination group.');
  if(kind==='exam'&&!extra.exam_group)bad('Choose GATE, NET, CUET or Other examinations.');
  const changed=old&&(old.kind!==kind||(old.opens||null)!==opens||(old.closes||null)!==closes||old.source_url!==source||old.pdf!==pdf||old.description!==description||(old.metadata?.amendment||'')!==extra.amendment);
  const supplied=Object.hasOwn(m,'eligibility');let eligibility=supplied?m.eligibility:old?.metadata?.eligibility;
  try{extra.eligibility=applicationKinds.includes(kind)?validateEligibility(eligibility):null}catch(e){bad(e.message)}
  let previousRules;try{previousRules=validateEligibility(old?.metadata?.eligibility)}catch{previousRules=null}
  if(old&&extra.eligibility&&input.eligibility_reconfirmed!==true&&(changed||JSON.stringify({...extra.eligibility,enabled:false})!==JSON.stringify(previousRules?{...previousRules,enabled:false}:null)))extra.eligibility={...extra.eligibility,verified:false,complete:false,enabled:false};
  if(extra.eligibility?.enabled&&(!extra.eligibility.verified||!extra.eligibility.complete))bad('Complete and verify eligibility before enabling the public checker.');
  if(extra.eligibility?.verified)reviewedSubjects=[...new Set(extra.eligibility.pathways.flatMap(p=>p.subjects).map(canonicalSubject))];
  for(const link of [extra.amendment,extra.application])if(link){
   let u;try{u=new URL(link)}catch{}
   if(!u||!['http:','https:'].includes(u.protocol)||u.username||u.password)bad('Use an HTTP or HTTPS official link.');
  }
  if(extra.verified&&extra.verified>new Date(Date.now()+19800000).toISOString().slice(0,10))bad('Verification cannot be in the future.');
  await q('UPDATE opportunities SET metadata=$1::text::jsonb WHERE id=$2',[JSON.stringify(extra),id]);
 }
 if(kind==='exam'&&input.metadata===undefined&&!old?.metadata?.exam_group)bad('Choose an examination group.');
 const ids=[...new Set((input.terms||[]).map(t=>typeof t==='object'?t.id:t))];
 if(ids.length>120||!ids.every(Number.isInteger))bad('Choose valid taxonomy terms.');
 if((kind==='phd'||kind==='project')&&(input.include_others===true||String(input.metadata?.other_subjects||'').trim())){
  await q("INSERT INTO opportunity_terms(kind,name) VALUES('subject','Others') ON CONFLICT DO NOTHING");
  const other=(await q("SELECT id FROM opportunity_terms WHERE kind='subject' AND lower(name)='others'")).rows[0];
  if(other&&!ids.includes(other.id))ids.push(other.id);
 }
 for(const name of reviewedSubjects){await q("INSERT INTO opportunity_terms(kind,name) VALUES('subject',$1) ON CONFLICT DO NOTHING",[name]);const row=(await q("SELECT id FROM opportunity_terms WHERE kind='subject' AND lower(name)=lower($1)",[name])).rows[0];if(row&&!ids.includes(row.id))ids.push(row.id)}
 if(ids.length>120)bad('Choose no more than 120 terms.');
 await q('DELETE FROM opportunity_links WHERE notice_id=$1',[id]);
 if(ids.length){
  const result=await q('INSERT INTO opportunity_links SELECT $1,id FROM opportunity_terms WHERE id IN (SELECT jsonb_array_elements_text($2::text::jsonb)::int) RETURNING term_id',[id,JSON.stringify(ids)]);
  if(result.rows.length!==ids.length)bad('A taxonomy term is unavailable.');
 }
 return {id,revision:(old?.revision||0)+1};
}
export async function editSelected(q,selection,changes,user){
 if(!Array.isArray(selection)||selection.length<1||selection.length>100)bad('Select between 1 and 100 notifications.');
 if(selection.some(n=>!uuid.test(n?.id)||!Number.isSafeInteger(n.revision)))bad('Invalid selection. Reload the list.');
 const state=changes?.state||null,opens=day(changes?.opens),closes=day(changes?.closes);
 if(!state&&!opens&&!closes)bad('Choose a publication action or an application date.');
 if(state&&!['published','draft','archived'].includes(state))bad('Choose a supported publication action.');
 if(state&&user.role==='author')throw problem(403,'An editor must change publication status.');
 // Bind only IDs and revisions. Large PDF text and taxonomy links stay in the database.
 const result=await q(`
  UPDATE opportunities AS o SET
   opens=coalesce($2::date,o.opens),closes=coalesce($3::date,o.closes),
   state=coalesce($4::text,o.state),
   publish_at=CASE WHEN $4='published' THEN now() WHEN $4='draft' THEN NULL ELSE o.publish_at END,
   metadata=CASE WHEN o.metadata->'eligibility' IS NOT NULL AND jsonb_typeof(o.metadata->'eligibility')='object' AND (($2::date IS NOT NULL AND $2::date IS DISTINCT FROM o.opens) OR ($3::date IS NOT NULL AND $3::date IS DISTINCT FROM o.closes)) THEN jsonb_set(jsonb_set(jsonb_set(o.metadata,'{eligibility,verified}','false'::jsonb),'{eligibility,complete}','false'::jsonb),'{eligibility,enabled}','false'::jsonb) ELSE o.metadata END,
   revision=o.revision+1,updated_at=now()
  FROM jsonb_to_recordset($1::text::jsonb) AS picked(id uuid,revision integer)
  WHERE o.id=picked.id AND o.revision=picked.revision AND o.state<>'deleted'
   AND ($5::boolean OR (o.owner_id=$6 AND o.state='draft'))
   AND ($4 IS DISTINCT FROM 'published' OR (o.description<>'' AND (o.source_url<>'' OR o.pdf<>'')))
   AND ($4 IS DISTINCT FROM 'archived' OR (o.state='published' AND o.publish_at<=now()))
   AND (coalesce($2::date,o.opens)<=coalesce($3::date,o.closes) OR
        coalesce($2::date,o.opens) IS NULL OR coalesce($3::date,o.closes) IS NULL)
  RETURNING o.id`,[JSON.stringify(selection),opens,closes,state,user.role!=='author',user.id]);
 if(result.rows.length!==selection.length)throw problem(409,'No changes saved. Check dates, publication requirements and revisions for all selected records.');
 return {updated:result.rows.length};
}
export async function changeTerm(q,b){
 if(!termKinds.includes(b.kind))bad('Unknown taxonomy.');
 const name=str(b.name,160);
 if(b.remove){const used=(await q('SELECT 1 FROM opportunity_links WHERE term_id=$1 LIMIT 1',[b.id])).rows.length;if(used)throw problem(409,'Remove this term from notifications first.');await q('DELETE FROM opportunity_terms WHERE id=$1 AND kind=$2',[b.id,b.kind]);}
 else if(!name)bad('Enter a term name.');
 else if(b.id){
  // Linked notices must invalidate cached topic embeddings after a taxonomy rename.
  const changed=await q('UPDATE opportunity_terms SET name=$1 WHERE id=$2 AND kind=$3 AND name<>$1 RETURNING id',[name,b.id,b.kind]);
  if(changed.rows.length)await q('UPDATE opportunities SET revision=revision+1,updated_at=now() WHERE id IN (SELECT notice_id FROM opportunity_links WHERE term_id=$1)',[b.id]);
 }
 else await q('INSERT INTO opportunity_terms(kind,name) VALUES($1,$2)',[b.kind,name]);
 return termList(q);
}
