import {performance} from 'node:perf_hooks';
import {readFile,writeFile} from 'node:fs/promises';
const [ports,output]=process.argv.slice(2),{reference,staging}=JSON.parse(await readFile(ports,'utf8'));
for(const origin of [reference,staging])if(new URL(origin).hostname!=='127.0.0.1')throw Error('Loopback only');
const paths=['/','/archive/','/research-projects/','/sitemap.xml','/notifications?q=NTA'];
async function measure(origin,clients,count){
 const timings=[];let next=0,failures=0,bytes=0;
 const start=performance.now();
 await Promise.all(Array.from({length:clients},async()=>{
  while(next<count){
   const path=paths[next++%paths.length],begin=performance.now();
   try{const r=await fetch(origin+path,{signal:AbortSignal.timeout(30000)});if(r.status!==200)failures++;bytes+=(await r.arrayBuffer()).byteLength}catch{failures++}
   timings.push(performance.now()-begin);
  }
 }));
 const seconds=(performance.now()-start)/1000;timings.sort((a,b)=>a-b);
 const at=q=>Number(timings[Math.ceil(q*timings.length)-1].toFixed(2));
 return {clients,requests:count,failures,bytes,seconds:+seconds.toFixed(2),rps:+(count/seconds).toFixed(1),p50ms:at(.5),p95ms:at(.95),p99ms:at(.99)};
}
const results={baseline:await measure(reference,1,25),staging:[]};
for(const [clients,count] of [[1,25],[10,100],[100,300],[4,500]])results.staging.push(await measure(staging,clients,count));
await writeFile(output,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
if(results.baseline.failures||results.staging.some(r=>r.failures))process.exitCode=1;
