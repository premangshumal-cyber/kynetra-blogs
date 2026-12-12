import {submitEnquiry,privateBucket} from './inbox.js';
import {visible} from './opportunities.js';
import {publicWhere,problem} from './repository.js';
import {design} from './preferences.js';
import {activeAd} from './public-ad.js';
export const publicActions=new Set(['enquiry','count','comment']);
async function liveDesign(query){
 const {rows}=await query('SELECT live FROM appearance WHERE singleton=1');
 return design(rows[0]?.live||{});
}
export async function handlePublicAction(req,res,db){
 const b=req.body||{};
   if(b.action==='enquiry')return res.status(201).json(await submitEnquiry(req,db.query));
   if(b.action==='comment'){
    let origin;try{origin=new URL(req.headers.origin).host}catch{}if(origin!==req.headers.host)throw problem(403,'Same-origin submission required');
    if(!(await liveDesign(db.query)).comments)throw problem(403,'Comments are closed.');
    const name=String(b.name||'').trim().slice(0,80),message=String(b.message||'').trim();if(!name||!message||message.length>2000)throw problem(400,'Enter a name and a comment of 1–2,000 characters.');
    const {rows}=await db.query('SELECT id FROM articles WHERE id=$1 AND '+publicWhere,[String(b.id)]);if(!rows.length)throw problem(404,'Article unavailable');
    const addr=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0],bucket='comment-'+(await privateBucket(addr)).slice(0,5);
    const result=await db.query("INSERT INTO login_attempts(bucket,began,count) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN 1 ELSE login_attempts.count+1 END,began=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN now() ELSE login_attempts.began END RETURNING count",[bucket]);
    if(result.rows[0].count>8)throw problem(429,'Submission limit reached. Try again later.');
    await db.query('INSERT INTO reader_comments(article_id,display_name,message) VALUES($1,$2,$3)',[b.id,name,message]);
    return res.status(202).json({ok:true});
   }
   if(b.action==='count'){
    if(req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return res.status(204).end();
    let origin;try{origin=new URL(req.headers.origin).host}catch{}
    if(origin!==req.headers.host)throw problem(403,'Same-origin request required');
    if(!(await liveDesign(db.query)).analytics)return res.status(204).end();
    if(!['view','notification','impression','click'].includes(b.event)||typeof b.id!=='string'||b.id.length>128)throw problem(400,'Invalid event');
    const records=b.event==='notification'?await db.query('SELECT 1 FROM opportunities o WHERE o.id::text=$1 AND '+visible,[b.id]):b.event==='view'?await db.query('SELECT id FROM articles WHERE id=$1 AND '+publicWhere,[b.id]):await db.query('SELECT document FROM campaigns WHERE id=$1',[b.id]);
    if(!records.rows.length||(!['view','notification'].includes(b.event)&&!activeAd(records.rows[0].document,Date.now())))return res.status(204).end();
    await db.query("INSERT INTO daily_counts(day,kind,target,count) VALUES((now() AT TIME ZONE 'UTC')::date,$1,$2,1) ON CONFLICT(day,kind,target) DO UPDATE SET count=daily_counts.count+1",[b.event,b.id]);
    return res.status(204).end();
   }
 throw problem(400,'Unknown public action');
}
