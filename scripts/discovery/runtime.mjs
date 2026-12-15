import postgres from 'postgres';
import {encoder} from './prepare.mjs';
import {runBatch} from './run.mjs';
import {validateSource,download} from './download.mjs';
import {previewPdf} from './rehearse.mjs';

async function main(){
 const {DISCOVERY_DATABASE_URL:url,DISCOVERY_DATABASE_NAME:name,DISCOVERY_DEADLINE}=process.env;
 const stop=Number(DISCOVERY_DEADLINE);
 const sql=postgres(url,{max:1,prepare:false,ssl:'verify-full',connect_timeout:10,connection:{statement_timeout:20000}});
 let processed=0;
 try{
  const session=await sql.reserve();
  try{
   const q=async(text,params=[])=>({rows:await session.unsafe(text,params)});
   if((await q('SELECT current_database() AS name')).rows[0].name!==name)throw Error('Database mismatch');
   let local;
   const encode=async(...args)=>{
    if(Date.now()>stop-5000)throw Error('Budget exhausted');
    local??=await encoder(process.cwd()+'/model');
    return local(...args);
   };
   const pdf=url=>validateSource(url).hostname==='kynetra.in'?previewPdf(url):download(url);
   while(processed<10 && Date.now()<stop-18000){
    const [next]=(await q(`SELECT id FROM discovery.public_jobs WHERE
      (SELECT enabled FROM discovery.settings WHERE singleton) AND
      (state='pending' OR (state='running' AND last_attempt<now()-interval '20 minutes'))
      ORDER BY publish_at,id LIMIT 1`)).rows;
    if(!next)break;
    const result=await runBatch(q,encode,pdf,1,next.id);
    if(result.busy)break;
    processed++;
   }
  }finally{session.release()}
 }finally{await sql.end({timeout:3})}
 console.log(JSON.stringify({processed,peakKiB:process.resourceUsage().maxRSS}));
}
if(process.argv[2]==='--check'){
 const encode=await encoder(process.cwd()+'/model');
 await encode('Geography');
}else try{await main()}catch{process.exitCode=1}
