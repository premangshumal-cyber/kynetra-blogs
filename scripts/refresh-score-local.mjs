// Operator-run local inference only. No credentials or network calls to hosted
// inference. Existing reviewed worker owns bounded direct PDF download/extraction.
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {concepts,model} from '../lib/discovery/model.js';
import {notices,scores} from '../lib/discovery/scores.js';
import {noticeLinks} from '../lib/notice-actions.js';
import {generateScoreModule} from './refresh-score-manifest.mjs';
const sha='47acb353fccb10524af39552355cd06c80d5a955';
const files={'config.json':'cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1','tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39','tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b','onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193'};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function finiteVector(v){return Array.isArray(v)&&v.length===384&&v.every(Number.isFinite)&&v.some(x=>x!==0)}
function cosine(a,b){let dot=0,x=0,y=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];x+=a[i]*a[i];y+=b[i]*b[i]}return Math.max(-1,Math.min(1,dot/Math.sqrt(x*y)))}
function fail(m){throw Error(m)}
export async function refreshMatrix({catalogue,records,oldNotices,oldScores,topics,topicVectors,prepare,encode,fetchPdf,expectedModel=model,maxChanged=10}){
 if(!Array.isArray(catalogue)||catalogue.length===0||catalogue.length>5000||!Array.isArray(records)||!Number.isInteger(maxChanged)||maxChanged<1||maxChanged>10)fail('Invalid or unbounded catalogue');
 const live=new Map();for(const x of catalogue){if(!Array.isArray(x)||x.length!==2||!uuid.test(x[0])||!Number.isSafeInteger(x[1])||x[1]<1||live.has(x[0]))fail('Invalid catalogue pair');live.set(...x)}
 const old=new Map(oldNotices.map(([id,revision],i)=>[id,{revision,i}]));
 const changed=[...live].filter(([id,rev])=>old.get(id)?.revision!==rev);
 if(changed.length>maxChanged)fail('Too many changed notices for one bounded local batch');
 if(!Array.isArray(topicVectors)||topicVectors.length!==topics.length)fail('Missing topic vectors');
 const vectors=new Map();for(const [topic,v] of topicVectors){if(!topics.includes(topic)||vectors.has(topic)||!finiteVector(v))fail('Invalid topic vector');vectors.set(topic,v)}
 const scoreRows=new Map(topics.map(topic=>[topic,[]]));
 for(const [id,revision] of live){const prev=old.get(id);if(prev?.revision!==revision)continue;
  for(const topic of topics){const s=oldScores.get(topic)?.[prev.i];if(!Number.isInteger(s)||Math.abs(s)>1000000)fail('Invalid original score');scoreRows.get(topic).push([id,revision,s])}
 }
 const needed=new Set(changed.map(([id])=>id)),byId=new Map();
 for(const r of records){if(!r||!needed.has(r.id)||byId.has(r.id)||live.get(r.id)!==r.revision||typeof r.title!=='string'||typeof r.description!=='string'||!Array.isArray(r.terms)||!r.terms.every(t=>t&&typeof t.name==='string'&&Object.keys(t).every(k=>k==='name'))||!Array.isArray(r.topics)||!r.topics.every(t=>typeof t==='string')||Object.keys(r).some(k=>!['id','revision','title','description','terms','topics','source_url','pdf'].includes(k)))fail('Changed record scope mismatch');byId.set(r.id,r)}
 if(byId.size!==needed.size)fail('Missing changed public record');
 let encoded=0;
 for(const [id,revision] of changed){
  const r=byId.get(id),passages=new Map();
  const doc=await prepare(r,fetchPdf,async({hash,body})=>{if(!/^[a-f0-9]{64}$/.test(hash)||typeof body!=='string'||body.length>1000)fail('Invalid prepared passage');if(!passages.has(hash)){const v=await encode(body);if(!finiteVector(v))fail('Invalid passage vector');passages.set(hash,v);encoded++}});
  if(doc.id!==id||doc.revision!==revision||doc.error||!doc.parts?.length||doc.parts.some(p=>!passages.has(p.hash))||(noticeLinks(r).pdf&&(!/^[a-f0-9]{64}$/.test(doc.digest||'')||!doc.parts.some(p=>p.page>0))))fail('Incomplete official PDF/text evidence; retain keyword fallback and retry only after verification');
  for(const topic of topics){const max=Math.max(...[...passages.values()].map(p=>cosine(p,vectors.get(topic))));scoreRows.get(topic).push([id,revision,Math.round(max*1000000)])}
 }
 const matrix={model:expectedModel,topics:topics.map(t=>[t,scoreRows.get(t)])};
 return {matrix,changed:changed.length,removed:[...old.keys()].filter(id=>!live.has(id)).length,encoded};
}
async function verifyModel(dir){for(const [name,digest] of Object.entries(files)){const hash=createHash('sha256');for await(const c of createReadStream(join(dir,name)))hash.update(c);if(hash.digest('hex')!==digest)fail('Pinned model file mismatch')}}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==8)fail('Usage: node scripts/refresh-score-local.mjs worker-dir model-dir public-catalogue.json changed-public-records.json topic-vectors.json candidate-scores.js');
 const [workerDir,modelDir,catPath,recordsPath,topicsPath,outPath]=process.argv.slice(2);
 const worker=await realpath(workerDir);if(execFileSync('git',['-C',worker,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==sha||execFileSync('git',['-C',worker,'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim())fail('Expected clean pinned worker checkout');
 await verifyModel(modelDir);
 const [catalogue,records,tv]=await Promise.all([catPath,recordsPath,topicsPath].map(async p=>JSON.parse(await readFile(p,'utf8'))));if(tv.model!==model)fail('Topic model mismatch');
 const {prepare,encoder}=await import(pathToFileURL(join(worker,'scripts/discovery/prepare.mjs')).href);
 const {download}=await import(pathToFileURL(join(worker,'scripts/discovery/download.mjs')).href);
 let local;const encode=async body=>{local??=await encoder(modelDir);return local(body)};
 const result=await refreshMatrix({catalogue,records,oldNotices:notices,oldScores:scores,topics:concepts,topicVectors:tv.topics,prepare,encode,fetchPdf:download});
 await writeFile(outPath,generateScoreModule(catalogue,result.matrix),{flag:'wx'});
 console.log(JSON.stringify({changed:result.changed,removed:result.removed,encoded:result.encoded,model,release:'candidate only'}));
}
