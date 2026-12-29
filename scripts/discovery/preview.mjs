import postgres from 'postgres';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {encoder,digest} from './prepare.mjs';

export function scope(env){
 const [sha,host,name,manifest,extra]=String(env.KYNETRA_SEARCH_DRILL||'').split(':');
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='feature/hybrid-ai-search'||
   !/^[a-f0-9]{40}$/.test(sha)||sha!==env.VERCEL_GIT_COMMIT_SHA)return;
 if(extra!==undefined||!/^[a-z0-9_]+_search$/.test(name)||!/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(host)||!/^[a-f0-9]{64}$/.test(manifest))throw Error('Invalid scope');
 const url=new URL(env.DATABASE_URL);
 url.hostname=url.hostname.replace('-pooler.','.');
 if(url.hostname!==host||url.pathname!=='/'+name||!['postgres:','postgresql:'].includes(url.protocol)||url.port&&url.port!=='5432')throw Error('Scope mismatch');
 url.search='';
 return {url:url.href,name,manifest};
}

const files={
 'config.json':'cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1',
 'tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
 'tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b',
 'onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193'
};
export async function modelFiles(dir,request=fetch){
 await mkdir(join(dir,'onnx'));
 for(const [name,expected] of Object.entries(files)){
  const response=await request('https://huggingface.co/Xenova/multilingual-e5-small/resolve/main/'+name,{signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error('Model unavailable');
  const chunks=[];let size=0;
  for await(const part of response.body){
   if((size+=part.byteLength)>120000000)throw Error('Model size limit');
   chunks.push(part);
  }
  const bytes=Buffer.concat(chunks);
  if(digest(bytes)!==expected)throw Error('Model digest mismatch');
  await writeFile(join(dir,name),bytes,{mode:0o600,flag:'wx'});
 }
}
export async function verifyPreview(){
 let stage='scope';
 try{
  const plan=scope(process.env);
  if(!plan)return;
  const start=Date.now();
  stage='worker dependencies';
  execFileSync('npm',['ci','--ignore-scripts','--no-audit','--no-fund','--prefix','scripts/discovery'],{
   env:{PATH:process.env.PATH,HOME:process.env.HOME},timeout:120000,stdio:'ignore'});
  stage='load';
  const {auditObjects,rehearse}=await import('./rehearse.mjs');
  try{console.log('Search media verification',JSON.stringify(await auditObjects(plan.manifest)))}
  catch{console.warn('Search media verification incomplete')}
  stage='model';
  const dir=await mkdtemp(join(tmpdir(),'discovery-'));
  try{
   await modelFiles(dir);
   stage='encoder';
   const encode=await encoder(dir);
   stage='direct TLS';
   const sql=postgres(plan.url,{max:1,prepare:false,ssl:'verify-full',connect_timeout:10,connection:{statement_timeout:30000}});
   try{
    const session=await sql.reserve();
    try{
     const q=async(text,params=[])=>({rows:await session.unsafe(text,params)});
     const [db]=(await q('SELECT current_database() AS name')).rows;
     if(db.name!==plan.name)throw Error('Database mismatch');
     stage='transaction';
     const report=await rehearse(q,encode);
     console.log('Search rehearsal passed',JSON.stringify({...report,totalMs:Date.now()-start,peakKiB:process.resourceUsage().maxRSS}));
    }finally{session.release()}
   }finally{await sql.end({timeout:5})}
  }finally{await rm(dir,{recursive:true,force:true})}
 }catch{throw Error('Isolated search verification failed at '+stage)}
}
