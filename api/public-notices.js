import {createHash} from 'node:crypto';
import {withDatabase} from '../lib/active-storage.js';
import {listNotices,getNotice,termList} from '../lib/opportunities.js';
import {kinds,regions} from '../lib/academic.js';

const version=1;
const allowed=['kind','region','subject','institution','qualification','category','q','page','archive'];
import {summary,detail} from '../lib/public-notice-view.js';
function send(req,res,data,cache=false){
 const tag='"'+createHash('sha256').update(JSON.stringify(data)).digest('hex')+'"';
 res.setHeader('ETag',tag);
 if(cache && process.env.VERCEL_ENV !== 'preview'){
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=60, stale-while-revalidate=30');
 }
 if(req.headers?.['if-none-match']?.split(',').some(x=>x.trim().replace(/^W\//,'')===tag))return res.status(304).end();
 return res.json(data);
}
export function publicNoticeHandler(db){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Vercel-CDN-Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'GET required.'});}
 if(!db)return res.status(503).json({error:'Notifications temporarily unavailable.'});
 try{
  const input=req.query||{};
  if(Object.values(input).some(v=>typeof v!=='string'))return res.status(400).json({error:'Invalid query.'});
  if(input.id){
   const n=await getNotice(db.query,input.id);
   return res.json({version,item:detail(n)});
  }
  if(input.view==='terms')return send(req,res,{version,terms:await termList(db.query,true),kinds,regions},Object.keys(input).length===1);
  const filters=Object.fromEntries(allowed.filter(k=>input[k]).map(k=>[k,input[k]]));
  const result=await listNotices(db.query,filters);
  const cacheable=!filters.q&&Object.keys(input).every(k=>allowed.includes(k))&&Number(filters.page||1)<=20;
  return send(req,res,{version,page:result.page,more:result.more,items:result.items.map(summary)},cacheable);
 }catch(e){const status=[400,404].includes(e.httpStatus)?e.httpStatus:503;return res.status(status).json({error:status===503?'Notifications temporarily unavailable.':status===404?'Notification unavailable.':'Invalid filters.'});}
};}
export default withDatabase((req,res,db)=>publicNoticeHandler(db)(req,res));
