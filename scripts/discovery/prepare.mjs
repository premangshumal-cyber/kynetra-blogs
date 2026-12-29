import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {noticeLinks} from '../../lib/notice-actions.js';
import {concepts} from '../../lib/discovery/model.js';
export const digest=b=>createHash('sha256').update(b).digest('hex');
export const source=n=>{const path=noticeLinks(n).pdf;return path?new URL(path,'https://kynetra.in').href:null};
export function split(body){
 const out=[];let text=body.normalize('NFC').replace(/\s+/gu,' ').trim();
 while(text){
  let end=text.length;
  if(end>950){end=text.lastIndexOf(' ',950);if(end<600)end=950}
  out.push(text.slice(0,end));
  if(end===text.length)break;
  text=text.slice(end-96);
 }
 return out;
}
export function extract(bytes){
 if(!bytes||bytes.length>12000000||bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Invalid PDF');
 const r=spawnSync(process.execPath,['--max-old-space-size=256',fileURLToPath(new URL('./extract.mjs',import.meta.url))],{
  input:bytes,timeout:process.env.KYNETRA_OCR==='1'?65000:30000,maxBuffer:1500000,env:{PATH:process.env.PATH,KYNETRA_OCR:process.env.KYNETRA_OCR,OMP_THREAD_LIMIT:'1'}});
 if(r.status!==0)throw Error('Protected, unreadable or timed out');
 return JSON.parse(r.stdout);
}
export async function encoder(folder){
 if(digest(readFileSync(folder+'/onnx/model_quantized.onnx'))!=='f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193')throw Error('Unexpected model');
 const {pipeline,env}=await import('@huggingface/transformers');
 env.allowRemoteModels=false;
 const pipe=await pipeline('feature-extraction',folder+'/',{dtype:'q8',session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
 return async (text,query=false)=>{
  const result=await pipe((query?'query: ':'passage: ')+text,{pooling:'mean',normalize:true});
  if(result.data.length!==384||!result.data.every(Number.isFinite))throw Error('Invalid embedding');
  return Array.from(result.data,x=>Math.round(x*100000)/100000)
 };
}
export async function prepare(n,fetchPdf,add){
 const parts=[],url=source(n);
 let error=null,hash=null;
 async function append(text,page){
  for(const body of split(text)){
   if(parts.length>=240){error='Passage limit';return}
   const hash=digest(body);
   await add({hash,body});parts.push({hash,page});
  }
 }
 await append([n.title,...(n.terms||[]).map(t=>t.name),...(n.topics||[]),n.description].join(' ').slice(0,5000),0);
 if(url){
  let pages,stage='PDF download failed';
  try{
   const bytes=await fetchPdf(url);
   stage='PDF integrity check failed';
   hash=digest(bytes);
   if(/^[0-9a-f]{64}\.pdf$/.test(n.pdf)&&hash+'.pdf'!==n.pdf){hash=null;throw Error('Digest mismatch')}
   stage='PDF extraction failed';
   ({pages,error}=extract(bytes));
  }catch{error=stage}
  if(pages){
   const edges=pages.map(t=>t.split('\n').map(x=>x.trim())).map(lines=>[lines[0],lines.at(-1)]);
   const repeated=line=>line.length>3&&edges.filter(pair=>pair.includes(line)).length>=Math.max(3,pages.length*.7);
   for(const [i,text] of pages.entries()){
    const lines=text.split('\n');
    await append(lines.filter((s,j)=>(j!==0&&j!==lines.length-1)||!repeated(s.trim())).join(' '),i+1);
   }
  }
 }
 if(url&&!error&&!parts.some(part=>part.page>0))error='No PDF passages';
 return {id:n.id,revision:n.revision,lease:n.lease,digest:hash,error,parts};
}
export {concepts};
