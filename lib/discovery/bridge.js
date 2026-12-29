// Preview-only, server-side client. Supabase never authorizes a notice listing.
import {model} from './model.js';

const ref='qkovotzjoeztqvfvurku';
// Credentials can outlive a comparison run. Keep both remote reads and
// publication mirroring opt-in, including withdrawals.
export const compareRemote=env=>env.VERCEL_ENV==='preview'&&env.KYNETRA_SEARCH_COMPARISON==='supabase';
export function bridge(env,mode,send=fetch){
 const secret=mode==='rank'?env.KYNETRA_RANK_TOKEN:env.KYNETRA_SYNC_TOKEN;
 if(!compareRemote(env)||env.VERCEL_GIT_REPO_OWNER!=='premangshumal-cyber'||
    env.VERCEL_GIT_REPO_SLUG!=='kynetra-blogs'||env.VERCEL_GIT_COMMIT_REF!=='feature/hybrid-ai-search'||
    !env.KYNETRA_PREVIEW_API_KEY||!secret||!/^[a-f0-9]{64}$/.test(secret)||
    !env.KYNETRA_INDEX_TARGET?.endsWith('/kynetra_search'))return;
 try{
  const u=new URL(env.DATABASE_URL);
  if(u.hostname.replace('-pooler.','.')+u.pathname!==env.KYNETRA_INDEX_TARGET)return;
 }catch{return}
 return async(action,body={})=>{
  if(mode==='rank'?action!=='rank':!['manifest','sync'].includes(action))throw Error('Scope');
  const res=await send('https://'+ref+'.supabase.co/rest/v1/rpc/kynetra_search_preview',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(mode==='rank'?2500:6000),
   headers:{apikey:env.KYNETRA_PREVIEW_API_KEY,'x-kynetra-auth':secret,'Content-Type':'application/json'},
   body:JSON.stringify({payload:{...body,action,model}})
  });
  if(!res.ok)throw Error('Index request failed');
  const data=await res.json();
  if(data?.model!==model)throw Error('Index mismatch');
  return data;
 };
}

// Only immutable public scoring fields are cached, never input, results, eligibility
// answers, user IDs or passages. Revision and page fingerprints are checked on every read.
const fields=new Map();
export const fingerprint=`md5(string_agg(d.hash||':'||d.page,',' ORDER BY d.ordinal))`;
export async function remoteRows(q,call,{where,params,exact,topic,phrase,profile},cache=fields){
 const source=(await q(`SELECT o.id,o.revision,${exact} exact_title,
  (SELECT ${fingerprint} FROM discovery.parts d WHERE d.id=o.id AND d.revision=o.revision) signature
  FROM opportunities o WHERE ${where.join(' AND ')} ORDER BY o.id LIMIT 501`,params)).rows;
 if(!source.length)return {rows:[]};
 if(source.length>500||source.some(r=>!r.signature))throw Error('Unindexed');
 const candidates=new Map(source.map(r=>[r.id,r]));
 const ids=source.map(({id,revision})=>{
  const hit=cache.get(id);
  const cached=!!(hit&&hit.revision===revision&&hit.until>Date.now()&&(!profile||hit.profile));
  if(cached)candidates.get(id).fields=hit.fields;
  return {id,revision,cached};
 });
 const {rows}=await call('rank',{ids,topic,phrase,profile});
 if(!Array.isArray(rows)||rows.length!==ids.length)throw Error('Coverage');
 return {rows:rows.map(([id,revision,sig,similarity,page,snippet,fresh])=>{
  const src=candidates.get(id);
  if(!src||revision!==src.revision||sig!==src.signature||
     (topic?(!Number.isFinite(similarity)||Math.abs(similarity)>1.001):similarity!==null)||
     (snippet!=null&&(!Number.isInteger(page)||page<1||typeof snippet!=='string'||snippet.length>440)))throw Error('Stale');
  candidates.delete(id);
  const data=src.fields||fresh;
  if(!data||typeof data.title!=='string'||!Array.isArray(data.subjects))throw Error('Missing fields');
  if(!src.fields){
   if(cache.size>=500)cache.delete(cache.keys().next().value);
   cache.set(id,{revision,fields:data,profile,until:Date.now()+60000});
  }
  return {...data,id,revision,exact_title:src.exact_title,similarity,page,snippet};
 })};
}
