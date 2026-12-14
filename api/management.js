import {mailbox} from '../lib/mailbox.js';
import {seoReport} from '../lib/seo.js';
import {withDatabase} from '../lib/active-storage.js';
import {publicActions,handlePublicAction} from '../lib/public-actions.js';
import {pageAction,inbox} from '../lib/inbox.js';
import {database} from '../lib/database.js';
import {identity} from '../lib/accounts.js';
import {readDesign,saveDesign} from '../lib/preferences.js';
import {problem} from '../lib/repository.js';
export function managementHandler(db=database()){
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
   if(!db)throw problem(503,'This module requires PostgreSQL.');
   if(req.method!=='POST')throw problem(405,'Method not allowed');
   const b=req.body||{};
   if(publicActions.has(b.action))return await handlePublicAction(req,res,db);
   const user=await identity(req,db);if(user?.role!=='administrator')throw problem(403,'Administrator access required');
   if(b.action==='mailSend'&&(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')))throw problem(403,'Use the Studio composer.');
   if(['mailSend','mailList','mailThread','mailChange','mailSettings','mailDraft'].includes(b.action))return res.json(await mailbox(b,db,user));
   if(b.action==='seo')return res.json(await seoReport(db));
   if(['page','savePage'].includes(b.action))return res.json(await pageAction(b,db.query));
   if(['inbox','resolve','removeEnquiry'].includes(b.action))return res.json(await inbox(b,db.query));
   if(b.action==='moderate'){
    if(!['approved','rejected'].includes(b.status))throw problem(400,'Invalid moderation status');
    await db.query('UPDATE reader_comments SET status=$1 WHERE id=$2',[b.status,b.id]);
   }
   if(['comments','moderate'].includes(b.action))return res.json((await db.query("SELECT c.id,c.display_name,c.message,a.slug FROM reader_comments c JOIN articles a ON a.id=c.article_id WHERE c.status='pending' ORDER BY c.created_at LIMIT 100")).rows);
   if(b.action==='design')return res.json(await readDesign(db.query));
   if(b.action==='saveDesign')return res.json(await saveDesign(db,b.version,b.design,b.publish===true));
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
