import {mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {database} from '../lib/database.js';
import {createRelease} from './static-release.mjs';
import {stagingRef,stagingStudioOrigin} from '../lib/staging-target.js';
const project='kynetra-infra-staging';
const publishRef=stagingRef(process.env.KYNETRA_PUBLISH_REF,process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_REF_NAME:undefined);
const studioOrigin=stagingStudioOrigin(publishRef);
const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,KYNETRA_PUBLISH_DATABASE_URL:url}=process.env;
if(!account||!token||!url)throw Error('Missing staging publishing bindings');
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+project;
async function get(path){const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Cannot check staging deployment or budget');return (await r.json())}
const info=(await get('')).result;
if(info.name!==project||info.domains.some(name=>!name.endsWith('.pages.dev')))throw Error('Staging project must have only pages.dev hostnames');
// Move through deployment history until the start of the UTC month. Allow at most 12 per day on average.
const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
let count=0;
for(let page=1;page<=20;page++){
 const d=(await get('/deployments?per_page=25&page='+page)).result;
 count+=d.filter(x=>Date.parse(x.created_on)>=month).length;
 if(!d.length||d.length<25||Date.parse(d.at(-1).created_on)<month)break;
}
const ratio=count/400;
for(const threshold of [.5,.75,.9,.95])if(ratio>=threshold)console.log('::warning::Staging deployment budget at '+threshold*100+'%');
if(count>=380)throw Error('Staging project has reached its deployment reserve');
const parent=await mkdtemp(join(tmpdir(),'kynetra-stage-')),out=join(parent,'site');
const db=database(url);
// Reuse immutable public PDFs. Newly published files come from the isolated Studio.
async function stagingMedia(id) {
 const existing = new URL('/media/' + id, 'https://' + project + '.pages.dev');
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
let summary;
try{
 summary=await db.transaction(async query=>{
  await query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await query("SET LOCAL statement_timeout='15s'");
  return createRelease({query},out,{getMedia:stagingMedia});
 });
}finally{await db.close()}
const previous=await fetch('https://'+info.subdomain+'/_release.json',{signal:AbortSignal.timeout(15000)});
if(previous.ok&&(await previous.json()).revision===summary.revision){console.log('Published content is current');process.exit(0)}
execFileSync(process.execPath,['scripts/pages-upload.mjs',out],{stdio:'inherit',env:{...process.env,KYNETRA_PUBLISH_DATABASE_URL:''}});
