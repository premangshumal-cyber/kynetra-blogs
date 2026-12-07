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
   if(b.action==='count'){
    if(req.headers.dnt==='1'||req.headers['sec-gpc']==='1')return res.status(204).end();
    let origin;try{origin=new URL(req.headers.origin).host}catch{}
    if(origin!==req.headers.host)throw problem(403,'Same-origin request required');
    if(!(await readDesign(db.query)).live.analytics)return res.status(204).end();
    if(!['view','impression','click'].includes(b.event)||typeof b.id!=='string'||b.id.length>128)throw problem(400,'Invalid event');
    const records=b.event==='view'?await db.query('SELECT id FROM articles WHERE id=$1 AND '+publicWhere,[b.id]):await db.query('SELECT document FROM campaigns WHERE id=$1',[b.id]);
    if(!records.rows.length||(b.event!=='view'&&!content.activeAd(records.rows[0].document,Date.now())))return res.status(204).end();
    await db.query("INSERT INTO daily_counts(day,kind,target,count) VALUES((now() AT TIME ZONE 'UTC')::date,$1,$2,1) ON CONFLICT(day,kind,target) DO UPDATE SET count=daily_counts.count+1",[b.event,b.id]);
    return res.status(204).end();
   }
   const user=await identity(req,db);if(user?.role!=='administrator')throw problem(403,'Administrator access required');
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
export default (req,res)=>managementHandler()(req,res);

