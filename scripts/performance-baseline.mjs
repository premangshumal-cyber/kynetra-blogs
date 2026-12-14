// Read-only, sequential production baseline. No load testing.
import {performance} from 'node:perf_hooks';
const base=new URL(process.env.BASELINE_URL||'https://kynetra.in');
if(base.protocol!=='https:')throw new Error('HTTPS required');
const routes=['/','/notifications','/phd-admissions/','/research-projects/','/central-government-jobs/','/state-government-jobs/','/exams/','/sitemap.xml','/feed.xml'];
const results=[];
for(const route of routes){
 for(let sample=1;sample<=3;sample++){
  const start=performance.now();
  const response=await fetch(new URL(route,base),{signal:AbortSignal.timeout(20000)});
  const headersMs=performance.now()-start;
  const body=await response.arrayBuffer();
  results.push({route,sample,status:response.status,headersMs:Math.round(headersMs),totalMs:Math.round(performance.now()-start),bytes:body.byteLength,cache:response.headers.get('x-vercel-cache'),cacheControl:response.headers.get('cache-control')});
 }
}
console.log(JSON.stringify({base:base.origin,measuredAt:new Date().toISOString(),results},null,2));
if(results.some(r=>r.status!==200))process.exitCode=1;
