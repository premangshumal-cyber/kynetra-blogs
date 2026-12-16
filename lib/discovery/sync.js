import {model} from './model.js';
import {fingerprint} from './bridge.js';

// Narrow projection. Never copy source URLs, uploaded file names, draft text,
// private Studio fields, unreviewed pathways or unlinked passages.
const documentSQL=`WITH eligible AS (
 SELECT o.* FROM opportunities o WHERE o.id=$1 AND o.revision=$2
 AND o.state IN ('published','archived') AND o.publish_at<=now()
 AND EXISTS(SELECT 1 FROM discovery.settings WHERE singleton AND enabled AND model=$3)
), notice AS (
 select id,revision,title,kind,region,closes,publish_at,state,description,left(extracted_text,4000) extracted_text,jsonb_strip_nulls(jsonb_build_object('eligibility',jsonb_build_object('summary',metadata->'eligibility'->'summary','verified',metadata->'eligibility'->'verified','complete',metadata->'eligibility'->'complete','enabled',metadata->'eligibility'->'enabled','pathways',case when metadata->'eligibility' @> '{"verified":true,"complete":true,"enabled":true}'::jsonb then metadata->'eligibility'->'pathways' end),'research_specialisations',metadata->'research_specialisations','reference',metadata->'reference','exam_name',metadata->'exam_name','exam_group',metadata->'exam_group')) metadata from eligible order by id
)
SELECT n.id,to_jsonb(n) notice,coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'kind',t.kind,'name',t.name))
 FROM opportunity_links l JOIN opportunity_terms t ON t.id=l.term_id WHERE l.notice_id=n.id),'[]') terms,
 (SELECT jsonb_agg(jsonb_build_object('ordinal',p.ordinal,'page',p.page,'hash',p.hash,'body',b.body,'embedding',b.embedding::text) ORDER BY p.ordinal)
 FROM discovery.parts p JOIN discovery.passages b USING(hash) WHERE p.id=n.id AND p.revision=n.revision) parts FROM notice n`;

export async function reconcile(db,call){
 if(!call)return;
 const q=db.query;
 const [scope]=(await q('SELECT current_database() AS name,enabled,model FROM discovery.settings WHERE singleton')).rows;
 if(scope?.name!=='kynetra_search'||scope.model!==model)return;
 const {rows,generation}=await call('manifest');
 if(!Array.isArray(rows)||!Number.isSafeInteger(generation))throw Error('Bad manifest');
 const remote=new Map(rows.map(([id,revision,sig])=>[id,{revision,sig}]));
 const live=(await q(`SELECT j.id,j.revision,${fingerprint} sig FROM discovery.public_jobs j
  LEFT JOIN discovery.parts d USING(id,revision) GROUP BY j.id,j.revision ORDER BY j.id`)).rows;
 const visible=new Map(live.map(r=>[r.id,r]));
 const changes=[];
 // Withdrawals are reconciled even when the worker is off. A changed revision
 // without any current passages must never inherit a prior revision's evidence.
 for(const [id,old] of remote){
  const now=visible.get(id);
  if(!now||(!now.sig||!scope.enabled)&&old.revision!==now.revision)changes.push({id,remove:true});
  if(changes.length===10)break;
 }
 let bytes=0;
 if(scope.enabled)for(const {id,revision,sig} of live){
  if(changes.length===10)break;
  const old=remote.get(id);
  if(!sig||old?.revision===revision&&old.sig===sig)continue;
  const doc=(await q(documentSQL,[id,revision,model])).rows[0];
  if(!doc?.parts?.length)continue;
  bytes+=Buffer.byteLength(JSON.stringify(doc));
  if(bytes>1600000)break;
  changes.push(doc);
 }
 if(!changes.length)return 0;
 const res=await call('sync',{generation,changes});
 if(res.applied!==changes.length)throw Error('Incomplete refresh');
 return res.applied;
}
