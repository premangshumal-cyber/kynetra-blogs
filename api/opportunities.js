import {withDatabase} from '../lib/active-storage.js';
import {identity} from '../lib/accounts.js';
import {listNotices,getNotice,saveNotice,editSelected,termList,changeTerm} from '../lib/opportunities.js';
import {captureBackup,backupList,recoverBackup} from '../lib/web-recovery.js';
import {problem} from '../lib/repository.js';
import {notices as rankedNotices} from '../lib/discovery/scores.js';
import {documentReview} from '../lib/discovery/pdf-review.js';
const scoreManifest=JSON.stringify(rankedNotices.map(([id,revision])=>({id,revision})));

export function opportunityHandler(db){return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST')return res.status(405).end();
 if(!db)return res.status(503).json({error:'Publishing database unavailable.'});
 try{
  const user=await identity(req,db);
  if(!user)throw problem(401,'Sign in to Kynetra Studio.');
  const b=req.body||{};
  switch(b.action){
   case 'duplicates':{
    const params=[b.id,b.raw,b.title,b.description,b.source,b.reference].map(s=>String(s||'').trim().slice(0,2500));
    const scope=user.role==='author'?' AND owner_id=$7':'';
    if(scope)params.push(user.id);
    return res.json((await db.query(`SELECT title FROM opportunities WHERE state<>'deleted' AND id::text<>$1 ${scope} AND (
     lower(title)=lower($2) OR lower(metadata->>'title')=lower(nullif($3,'')) OR lower(coalesce(nullif(metadata->>'description',''),left(description,220)))=lower(nullif($4,'')) OR source_url=nullif($5,'') OR lower(metadata->>'reference')=lower(nullif($6,''))) ORDER BY updated_at DESC LIMIT 10`,params)).rows);
   }
   case 'list':return res.json(await listNotices(db.query,b,user));
   case 'overview':{
    const scope=user.role==='author'?" AND owner_id=$1":"",params=user.role==='author'?[user.id]:[];
    const day="(now() AT TIME ZONE 'Asia/Kolkata')::date";
    const pending="kind IN ('phd','project','central','state','exam') AND NOT (coalesce(metadata->'eligibility'->>'verified','false')='true' AND coalesce(metadata->'eligibility'->>'complete','false')='true')";
    const scoreBind='$'+(params.length+1);
    const [counts,recent,attention]=await Promise.all([
     db.query("SELECT count(*)::int AS total,count(*) FILTER (WHERE state='published' AND publish_at<=now())::int AS published,count(*) FILTER (WHERE state='draft')::int AS drafts,count(*) FILTER (WHERE state='published' AND publish_at>now())::int AS scheduled,count(*) FILTER (WHERE "+pending+" AND state='published' AND publish_at<=now() AND (closes IS NULL OR closes>="+day+"))::int AS eligibility_pending,count(*) FILTER (WHERE "+pending+" AND (state='archived' OR (state='published' AND publish_at<=now() AND closes<"+day+")))::int AS eligibility_historical,count(*) FILTER (WHERE state='published' AND publish_at<=now() AND closes BETWEEN "+day+" AND "+day+"+7)::int AS closing,count(*) FILTER (WHERE state IN ('published','archived') AND publish_at<=now() AND score.id IS NULL)::int AS ranking_pending FROM opportunities LEFT JOIN jsonb_to_recordset("+scoreBind+"::text::jsonb) AS score(id uuid,revision int) ON score.id=opportunities.id AND score.revision=opportunities.revision WHERE state<>'deleted'"+scope,[...params,scoreManifest]),
     listNotices(db.query,{omit_deleted:true},user),
     db.query("SELECT id,title,CASE WHEN state='draft' THEN 'Draft not touched for over a week' WHEN source_url='' AND pdf='' THEN 'No official website or PDF attached' ELSE 'Eligibility review needed' END AS reason FROM opportunities WHERE ((state='draft' AND updated_at<now()-interval '7 days') OR (state='published' AND publish_at<=now() AND (closes IS NULL OR closes>="+day+") AND ((source_url='' AND pdf='') OR ("+pending+"))))"+scope+" ORDER BY CASE WHEN state='published' THEN 0 ELSE 1 END,closes ASC NULLS LAST,updated_at DESC,id LIMIT 10",params)
    ]);
    return res.json({counts:counts.rows[0],recent:recent.items.slice(0,5),attention:attention.rows});
   }
   case 'terms':return res.json(await termList(db.query));
   case 'get':{const notice=await getNotice(db.query,b.id,user);return res.json({...notice,document_review:documentReview(notice)})}
   case 'save':return res.json(await db.transaction(q=>saveNotice(q,b.notice,user)));
   case 'editSelected':return res.json(await db.transaction(q=>editSelected(q,b.selection,b.changes,user)));
   case 'bulk':{
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>100)throw problem(400,'Provide 1–100 notification records.');
    const saved=await db.transaction(async q=>{const out=[];for(const notice of b.items)out.push(await saveNotice(q,notice,user));return out});
    return res.json({saved});
   }
   case 'term':
    if(user.role==='author')throw problem(403,'Editor access required.');
    return res.json(await db.transaction(q=>changeTerm(q,b)));
  }
  if(user.role!=='administrator')throw problem(403,'Administrator access required.');
  if(b.action==='monitor'){
   const start=Date.now();
   const stats=(await db.query("SELECT now() AS checked_at,current_database() AS database,(SELECT count(*) FROM opportunities) AS notifications,(SELECT count(*) FROM articles) AS articles,(SELECT count(*) FROM opportunities WHERE state='published' AND publish_at>now()) AS scheduled")).rows[0];
   return res.json({...stats,query_ms:Date.now()-start});
  }
  if(b.action==='backups')return res.json(await backupList());
  if(b.action==='backup')return res.json(await captureBackup(db));
  if(b.action==='restore'&&b.confirm===b.name)return res.json(await recoverBackup(db,b.name));
  throw problem(400,'Unknown operation.');
 }catch(e){
  const conflict=['23505','23503'].includes(e.code);
  const status=e.httpStatus|| (conflict?409:500);
  return res.status(status).json({error:status===500?'Operation failed. Reload and try again.':conflict?'The record already exists or is still in use.':e.message});
 }
}}
export default withDatabase((req,res,db)=>opportunityHandler(db)(req,res));
