import {withDatabase} from '../lib/active-storage.js';
import {listNotices,getNotice,termList} from '../lib/opportunities.js';
import {kinds,regions,noticePath} from '../lib/academic.js';

const version=1;
const allowed=['kind','region','subject','institution','qualification','category','q','page','archive'];
const fields=['id','title','kind','region','opens','closes','publish_at','updated_at','status','terms'];
const pick=(row,keys)=>Object.fromEntries(keys.map(k=>[k,row[k]??null]));
const safeUrl=value=>{
 try {const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;} catch{return null;}
};
const summary=row=>({...pick(row,fields),path:noticePath(row)});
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
   const source=safeUrl(n.source_url),direct=source&&/\.pdf(?:$|[?#])/i.test(source);
   return res.json({version,item:{...summary(n),description:n.description,official_url:direct?null:source,pdf_url:/^[a-f0-9]{64}\.pdf$/.test(n.pdf||'')?'/api/media?id='+n.pdf:direct?source:null,application_url:safeUrl(n.metadata?.application),amendment_url:safeUrl(n.metadata?.amendment),reference:n.metadata?.reference||null,verified:n.metadata?.verified||null}});
  }
  if(input.view==='terms')return res.json({version,terms:await termList(db.query,true),kinds,regions});
  const filters=Object.fromEntries(allowed.filter(k=>input[k]).map(k=>[k,input[k]]));
  const result=await listNotices(db.query,filters);
  return res.json({version,page:result.page,more:result.more,items:result.items.map(summary)});
 }catch(e){const status=[400,404].includes(e.httpStatus)?e.httpStatus:503;return res.status(status).json({error:status===503?'Notifications temporarily unavailable.':status===404?'Notification unavailable.':'Invalid filters.'});}
};}
export default withDatabase((req,res,db)=>publicNoticeHandler(db)(req,res));
