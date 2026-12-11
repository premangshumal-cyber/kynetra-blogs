import {neon} from '@neondatabase/serverless';
import {handlePublicAction,publicActions} from '../lib/public-actions.js';

const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const error=(status,message)=>Response.json({error:message},{status,headers:noStore});
async function readBody(req){
 if(!req.body)return null;
 const reader=req.body.getReader(),chunks=[];let n=0;
 while(true){
  const {done,value}=await reader.read();if(done)break;
  n+=value.length;if(n>24576){await reader.cancel();throw Object.assign(new Error('Request is too large.'),{httpStatus:413})}
  chunks.push(value);
 }
 try{return await new Response(new Blob(chunks)).json()}catch{return null}
}
// An isolate-local burst guard bounds optional writes before they reach the shared database.
const buckets=new Map();
function allowBurst(key,now){
 const old=buckets.get(key);
 if(old&&old.until>now){old.count++;return old.count<=30}
 if(buckets.size>=2048){for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);if(buckets.size>=2048)return false}
 buckets.set(key,{until:now+60000,count:1});return true;
}
export async function publicAction(req,env){
 if(req.method!=='POST')return error(405,'POST required.');
 if(req.headers.get('Origin')!==new URL(req.url).origin)return error(403,'Submit from the Kynetra site.');
 if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return error(415,'JSON required.');
 if(!env.PUBLIC_ACTIONS_DB)return error(503,'Submission service is unavailable.');
 try{
  const body=await readBody(req);if(!body||!publicActions.has(body.action))return error(400,'Unknown public action.');
  if(body.action==='count'&&(req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'))return new Response(null,{status:204,headers:noStore});
  if(!allowBurst(req.headers.get('CF-Connecting-IP')||'unknown',Date.now()))return error(429,'Submission limit reached.');
  const sql=neon(env.PUBLIC_ACTIONS_DB);
  const db={query:(text,params=[])=>sql.query(text,params,{fullResults:true,fetchOptions:{signal:AbortSignal.timeout(5000)}})};
  const headers={'origin':req.headers.get('Origin'),'host':new URL(req.url).host,'x-vercel-forwarded-for':req.headers.get('CF-Connecting-IP')||'unknown','dnt':req.headers.get('DNT'),'sec-gpc':req.headers.get('Sec-GPC')};
  let status=200;
  const res={status(code){status=code;return res},json(value){return Response.json(value,{status,headers:noStore})},end(){return new Response(null,{status,headers:noStore})}};
  return await handlePublicAction({body,headers},res,db);
 }catch(e){return error(e.httpStatus||503,e.httpStatus?e.message:'Submission service is unavailable.')}
}
