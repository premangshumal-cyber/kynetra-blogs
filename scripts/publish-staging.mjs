import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {database} from '../lib/database.js';
import {createRelease} from './static-release.mjs';
import {verifyReleaseSeal} from './release-seal.mjs';
import {verifyHostedRelease} from './hosted-release-check.mjs';
import {stagingRef,stagingStudioOrigin,stagingPagesOrigin,stagingSnapshot} from '../lib/staging-target.js';
const project='kynetra-infra-staging';
const publishRef=stagingRef(process.env.KYNETRA_PUBLISH_REF,process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_REF_NAME:undefined);
const studioOrigin=stagingStudioOrigin(publishRef);
const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,KYNETRA_PUBLISH_DATABASE_URL:url}=process.env;
if(!account||!token||!url)throw Error('Missing staging publishing bindings');
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+project;
async function get(path){const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Cannot check staging deployment or budget');const data=await r.json();if(!data.success)throw Error('Provider rejected staging audit');return data}
const info=(await get('')).result;
const stableOrigin=stagingPagesOrigin(publishRef,info);
// Move through deployment history until the start of the UTC month. Allow at most 12 per day on average.
const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
let count=0,complete=false;
const seen=new Set();
for(let page=1;page<=20;page++){
 const {result:d,result_info:pagination}=await get('/deployments?per_page=25&page='+page);
 if(!Array.isArray(d)||d.some(x=>!x.id||!Number.isFinite(Date.parse(x.created_on))||seen.has(x.id)))throw Error('Invalid or repeated deployment history');
 for(const x of d)seen.add(x.id);
 count+=d.filter(x=>Date.parse(x.created_on)>=month).length;
 if(count>=380)throw Error('Staging project has reached its deployment reserve');
 if(!d.length||(Number.isInteger(pagination?.total_pages)&&page>=pagination.total_pages)||(!pagination?.total_pages&&d.length<25)){complete=true;break}
}
if(!complete)throw Error('Staging deployment history exceeded bounded audit');
const ratio=count/400;
for(const threshold of [.5,.75,.9,.95])if(ratio>=threshold)console.log('::warning::Staging deployment budget at '+threshold*100+'%');
if(count>=380)throw Error('Staging project has reached its deployment reserve');
const parent=await mkdtemp(join(tmpdir(),'kynetra-stage-')),out=join(parent,'site');
const db=database(url);
// Reuse immutable public PDFs. Newly published files come from the isolated Studio.
async function stagingMedia(id) {
 const existing = new URL('/media/' + id, stableOrigin);
 let response = await fetch(existing, {redirect: 'error', signal: AbortSignal.timeout(30000)});
 if (response.status === 404) {
  await response.body?.cancel();
  const studio = new URL('/api/media',studioOrigin);
  studio.searchParams.set('id', id);
  const bypass = process.env.KYNETRA_STAGE_PREVIEW_BYPASS;
  const headers = bypass ? {'x-vercel-protection-bypass': bypass} : {};
  response = await fetch(studio, {headers, redirect: 'error', signal: AbortSignal.timeout(30000)});
 }
 if (response.status !== 200) throw Error('Published staging media unavailable: ' + id);
 const chunks = [];
 let size = 0;
 for await (const part of response.body) {
  size += part.length;
  if (size > 25 * 1024 * 1024) throw Error('Staging media exceeds file budget');
  chunks.push(part);
 }
 return Buffer.concat(chunks);
}
const scopeSql="SELECT current_database() AS database,(SELECT version::text FROM content_clock WHERE singleton=1) AS version,((now() AT TIME ZONE 'Asia/Kolkata')::date)::text AS day";
let stamp;
try{
 await db.transaction(async query=>{
  await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await query("SET LOCAL statement_timeout='15s'");
  stamp=stagingSnapshot((await query(scopeSql)).rows[0]);
  await createRelease({query},out,{getMedia:stagingMedia});
 });
 const expected=await verifyReleaseSeal(out);
 const previous=await fetch(new URL('/_release.json',stableOrigin),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 const prior=previous.ok?await previous.json():null;
 if(!previous.ok)await previous.body?.cancel();
 if(stagingSnapshot((await db.query(scopeSql)).rows[0])!==stamp)throw Error('Staging content or Kolkata date changed during release; regenerate');
 if(prior&&['revision','audience','sealVersion','notices','media','files','publicIdSha256'].every(k=>prior[k]===expected[k])){
  const acceptance=await verifyHostedRelease(out,stableOrigin);
  console.log('Published content is current',JSON.stringify(acceptance));
 }
 else execFileSync(process.execPath,['scripts/pages-upload.mjs',out],{stdio:'inherit',env:{...process.env,KYNETRA_PUBLISH_DATABASE_URL:''}});
}finally{
 await db.close();
 await rm(parent,{recursive:true,force:true});
}
