import {stagingRead,readCurrentReceipt} from './staging-read.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {database} from '../lib/database.js';
import {createRelease} from './static-release.mjs';
import {verifyReleaseSeal} from './release-seal.mjs';
import {verifyHostedRelease} from './hosted-release-check.mjs';
import {stagingRef,stagingStudioOrigin,stagingPagesOrigin,publisherSnapshot,publisherScopeSQL,stagingMode} from '../lib/staging-target.js';
const project='kynetra-infra-staging';
const mode=stagingMode(process.env.KYNETRA_STAGING_PUBLISH_ENABLED);
const publishRef=stagingRef(process.env.KYNETRA_PUBLISH_REF,process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_REF_NAME:undefined);
const studioOrigin=stagingStudioOrigin(publishRef);
const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,KYNETRA_PUBLISH_DATABASE_URL:url}=process.env;
if(!account||!token||!url)throw Error('Missing staging publishing bindings');
if(!/^[0-9a-f]{32}$/.test(account))throw Error('Invalid staging account binding');
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+project;
async function get(path){const r=await fetch(base+path,{redirect:'error',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Cannot check staging deployment or budget');const data=await r.json();if(!data.success)throw Error('Provider rejected staging audit');return data}
console.log('Checking the isolated Pages project');
const info=(await get('')).result;
const stableOrigin=stagingPagesOrigin(publishRef,info);
if(publishRef!=='integration/infra-experience'||info.production_branch===publishRef)
 throw Error('Expected an isolated integration preview');
const movingRead=stagingRead(stableOrigin);
// Move through deployment history until the start of the UTC month. Allow at most 12 per day on average.
console.log('Checking the Pages deployment budget');
const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
let count=0,complete=false,latestPreview;
const seen=new Set();
for(let page=1;page<=20;page++){
 const {result:d,result_info:pagination}=await get('/deployments?per_page=25&page='+page);
 if(!Array.isArray(d)||d.some(x=>!x.id||!Number.isFinite(Date.parse(x.created_on))||seen.has(x.id)))throw Error('Invalid or repeated deployment history');
 for(const x of d){
  seen.add(x.id);
  if(x.environment==='preview' && x.deployment_trigger?.metadata?.branch===publishRef &&
     x.latest_stage?.status==='success' && x.latest_stage?.name==='deploy' &&
     (!latestPreview||Date.parse(x.created_on)>Date.parse(latestPreview.created_on)))latestPreview=x;
 }
 count+=d.filter(x=>Date.parse(x.created_on)>=month).length;
 if(count>=380)throw Error('Staging project has reached its deployment reserve');
 if(!d.length||(Number.isInteger(pagination?.total_pages)&&page>=pagination.total_pages)||(!pagination?.total_pages&&d.length<25)){complete=true;break}
}
if(!complete)throw Error('Staging deployment history exceeded bounded audit');
const ratio=count/400;
for(const threshold of [.5,.75,.9,.95])if(ratio>=threshold)console.log('::warning::Staging deployment budget at '+threshold*100+'%');
if(count>=380)throw Error('Staging project has reached its deployment reserve');
const db=database(url);
const parent=await mkdtemp(join(tmpdir(),'kynetra-stage-')),out=join(parent,'site');
// Reuse immutable public PDFs. Newly published files come from the isolated Studio.
async function stagingMedia(id) {
 const existing = new URL('/media/' + id, stableOrigin);
 let response = await movingRead(existing, {redirect: 'error', signal: AbortSignal.timeout(30000)});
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
async function readSnapshot(build=false){
 return db.transaction(async query=>{
  await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await query("SET LOCAL statement_timeout='15s'");
  const stamp=publisherSnapshot((await query(publisherScopeSQL)).rows[0]);
  if(build)await createRelease({query},out,{getMedia:stagingMedia});
  return stamp;
 });
}
try{
 console.log('Validating the staging reader and building the snapshot');
 const stamp=await readSnapshot(true);
 console.log('Checking the generated seal');
 const expected=await verifyReleaseSeal(out);
 console.log('Reading the current branch receipt');
 const prior=await readCurrentReceipt(stableOrigin,movingRead);
 console.log('Checking for content and deadline changes');
 if(await readSnapshot()!==stamp)throw Error('Staging content or Kolkata date changed during release; regenerate');
 if(mode==='verify'){
  console.log('Read-only preflight passed. No deployment requested.',JSON.stringify({
   revision:expected.revision,notices:expected.notices,files:expected.files,media:expected.media,
   publicIdSha256:expected.publicIdSha256,monthlyDeployments:count
  }));
 }
 else if(['revision','audience','sealVersion','notices','media','files','publicIdSha256'].every(k=>prior[k]===expected[k])){
  // A prior upload may have succeeded even when its hosted checks failed.
  // Recheck both hosts without creating a duplicate deployment.
  if(!latestPreview||!/^[a-f0-9-]{36}$/.test(latestPreview.id)||
    latestPreview.url!=='https://'+latestPreview.id.slice(0,8)+'.'+project+'.pages.dev'){
   console.log('Cannot identify a matching successful integration preview.');
   throw Error('Missing immutable preview');
  }
  console.log('Verifying existing Pages deployment',latestPreview.id);
  const immutableAcceptance=await verifyHostedRelease(out,latestPreview.url,{transport:stagingRead(latestPreview.url)});
  const movingAcceptance=await verifyHostedRelease(out,stableOrigin,{transport:movingRead});
  console.log('Published content is current',JSON.stringify({id:latestPreview.id,immutableAcceptance,movingAcceptance}));
 }
 else execFileSync(process.execPath,['scripts/pages-upload.mjs',out],{stdio:'inherit',env:{
   KYNETRA_PAGES_ACCESS_ID:process.env.KYNETRA_PAGES_ACCESS_ID,KYNETRA_PAGES_ACCESS_SECRET:process.env.KYNETRA_PAGES_ACCESS_SECRET,
   CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,
   KYNETRA_PUBLISH_REF:publishRef,GITHUB_ACTIONS:process.env.GITHUB_ACTIONS,GITHUB_REF_NAME:process.env.GITHUB_REF_NAME,GITHUB_SHA:process.env.GITHUB_SHA}});
}finally{
 try{await db.close()}finally{await rm(parent,{recursive:true,force:true})}
}
