import {papers} from '../lib/papers.js';
import {seoReport} from '../lib/seo.js';
import {visible} from '../lib/opportunities.js';
import {withDatabase} from '../lib/active-storage.js';
import {createHash} from 'node:crypto';
import {pageAction,submitEnquiry,inbox} from '../lib/inbox.js';
import {draftConfig,makeEnquiryDraft} from '../lib/zoho-draft.js';
import {database} from '../lib/database.js';
import {identity} from '../lib/accounts.js';
import {readDesign,saveDesign} from '../lib/preferences.js';
import {publicWhere,problem} from '../lib/repository.js';
import content from '../lib/content.bundle.cjs';
export function managementHandler(db=database()){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
   if(!db)throw problem(503,'This module requires PostgreSQL.');
   if(req.method!=='POST')throw problem(405,'Method not allowed');
   const b=req.body||{};
   if(b.action==='enquiry')return res.status(201).json(await submitEnquiry(req,db.query));
   if(b.action==='comment'){
    let origin;try{origin=new URL(req.headers.origin).host}catch{}if(origin!==req.headers.host)throw problem(403,'Same-origin submission required');
    if(!(await readDesign(db.query)).live.comments)throw problem(403,'Comments are closed.');
    const name=String(b.name||'').trim().slice(0,80),message=String(b.message||'').trim();if(!name||!message||message.length>2000)throw problem(400,'Enter a name and a comment of 1–2,000 characters.');
    const {rows}=await db.query('SELECT id FROM articles WHERE id=$1 AND '+publicWhere,[String(b.id)]);if(!rows.length)throw problem(404,'Article unavailable');
    const addr=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0],bucket='comment-'+createHash('sha256').update(addr).digest('hex').slice(0,5);
    const result=await db.query("INSERT INTO login_attempts(bucket,began,count) VALUES($1,now(),1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN 1 ELSE login_attempts.count+1 END,began=CASE WHEN login_attempts.began<now()-interval '1 hour' THEN now() ELSE login_attempts.began END RETURNING count",[bucket]);
    if(result.rows[0].count>8)throw problem(429,'Submission limit reached. Try again later.');
    await db.query('INSERT INTO reader_comments(article_id,display_name,message) VALUES($1,$2,$3)',[b.id,name,message]);
    return res.status(202).json({ok:true});
   }
   if(b.action==='count'){
    if(req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return res.status(204).end();
    let origin;try{origin=new URL(req.headers.origin).host}catch{}
    if(origin!==req.headers.host)throw problem(403,'Same-origin request required');
    if(!(await readDesign(db.query)).live.analytics)return res.status(204).end();
    if(!['view','notification','impression','click'].includes(b.event)||typeof b.id!=='string'||b.id.length>128)throw problem(400,'Invalid event');
    const records=b.event==='notification'?await db.query('SELECT 1 FROM opportunities o WHERE o.id::text=$1 AND '+visible,[b.id]):b.event==='view'?await db.query('SELECT id FROM articles WHERE id=$1 AND '+publicWhere,[b.id]):await db.query('SELECT document FROM campaigns WHERE id=$1',[b.id]);
    if(!records.rows.length||(!['view','notification'].includes(b.event)&&!content.activeAd(records.rows[0].document,Date.now())))return res.status(204).end();
    await db.query("INSERT INTO daily_counts(day,kind,target,count) VALUES((now() AT TIME ZONE 'UTC')::date,$1,$2,1) ON CONFLICT(day,kind,target) DO UPDATE SET count=daily_counts.count+1",[b.event,b.id]);
    return res.status(204).end();
   }
   const user=await identity(req,db);if(user?.role!=='administrator')throw problem(403,'Administrator access required');
   if(b.action==='zohoDraftStatus')return res.json({enabled:!!draftConfig()});
   if(b.action==='createZohoDraft'){
    let origin;try{origin=new URL(req.headers.origin).host}catch{}
    if(origin!==req.headers.host)throw problem(403,'Same-origin request required');
    return res.json(await makeEnquiryDraft(b,db.query));
   }
   if(['papers','savePaper'].includes(b.action)){
    let host;try{host=new URL(req.headers.origin).host}catch{}
    if(!host||host!==req.headers.host)throw problem(403,'Same-origin request required');
    return res.json(await papers(b,db.query));
   }
   if(b.action==='seo')return res.json(await seoReport(db));
   if(['page','savePage'].includes(b.action))return res.json(await pageAction(b,db.query));
   if(['inbox','resolve','removeEnquiry'].includes(b.action))return res.json(await inbox(b,db.query));
   if(b.action==='moderate'){
    if(!['approved','rejected'].includes(b.status))throw problem(400,'Invalid moderation status');
    await db.query('UPDATE reader_comments SET status=$1 WHERE id=$2',[b.status,b.id]);
   }
   if(['comments','moderate'].includes(b.action))return res.json((await db.query("SELECT c.id,c.display_name,c.message,a.slug FROM reader_comments c JOIN articles a ON a.id=c.article_id WHERE c.status='pending' ORDER BY c.created_at LIMIT 100")).rows);
   if(b.action==='design')return res.json(await readDesign(db.query));
   if(b.action==='saveDesign'){
    if(req.headers.origin){
     let host;try{host=new URL(req.headers.origin).host}catch{}
     if(host!==req.headers.host)throw problem(403,'Same-origin request required');
    }
    return res.json(await saveDesign(db,b.version,b.design,b.publish===true,b.brandOnly===true));
   }
   if(b.action==='history')return res.json((await db.query('SELECT id,saved_at,document FROM appearance_history ORDER BY id DESC LIMIT 30')).rows);
   if(b.action==='report'){
    const dates=[b.start,b.end];if(!dates.every(v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v)))||b.start>b.end)throw problem(400,'Choose a valid date range.');
    return res.json((await db.query('SELECT day::text,kind,target,count::int FROM daily_counts WHERE day BETWEEN $1::date AND $2::date ORDER BY day,kind,target',dates)).rows);
   }
   throw problem(400,'Unknown action');
  }catch(e){return res.status(e.httpStatus||500).json({error:e.httpStatus?e.message:'Management operation unavailable.'})}
 };
}
export default withDatabase((req,res,db)=>managementHandler(db)(req,res));
