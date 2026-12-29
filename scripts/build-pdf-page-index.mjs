// Offline operator-only tool: input is a manifest of exact public revisions
// whose official bytes were individually SHA-256 matched to trusted inventory.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pageKeys} from '../lib/discovery/pdf-terms.js';
const [manifestPath,pdfDir,extractDir,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node scripts/build-pdf-page-index.mjs manifest.json pdf-directory extraction-directory candidate.js');
const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
if(!Array.isArray(manifest)||manifest.length>200)throw Error('Manifest outside bound');
const meta=[],lookup=new Map(),ids=new Set();
for(const r of manifest){
 if(!r.verified)continue;
 if(!['phd','project','central','state','exam'].includes(r.kind))throw Error('Unsupported public notice kind');
 if(!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||ids.has(r.id)||!/^https:\/\/[a-z\d.-]+\/[^?#]*\.pdf(?:[?#].*)?$/i.test(r.source)||!/^([\da-f]{64})$/.test(r.expected)||r.sha!==r.expected)throw Error('Invalid verified source metadata');
 ids.add(r.id);
 const file=join(pdfDir,'kynetra-verified-'+r.id+'.pdf'),extractPath=join(extractDir,r.id+'.json');
 if(!existsSync(extractPath))continue; // Explicit gap: no complete selectable extraction.
 const bytes=readFileSync(file);if(bytes.length>12000000||bytes.subarray(0,5).toString()!=='%PDF-'||createHash('sha256').update(bytes).digest('hex')!==r.sha)throw Error('Source byte mismatch');
 const extraction=JSON.parse(readFileSync(extractPath,'utf8'));
 if(extraction.method!=='selectable'||extraction.source_hash!==r.sha||extraction.error||!Array.isArray(extraction.pages)||!extraction.pages.length||extraction.pages.length>110||extraction.pages.some(p=>typeof p!=='string')||extraction.pages.reduce((n,p)=>n+p.length,0)>200000)throw Error('Incomplete extraction');
 const index=meta.length;meta.push([r.id,r.revision,r.source,r.sha,extraction.pages.length]);
 for(let page=1;page<=extraction.pages.length;page++){
  for(const key of pageKeys(extraction.pages[page-1])){
   const list=lookup.get(key)||[];if(!list.some(([id])=>id===index))list.push([index,page]);lookup.set(key,list);
  }
 }
}
if(!meta.length||lookup.size>350000)throw Error('Empty or oversized verified index');
// Sorted fixed-width binary records (8-byte phrase key, 2-byte document, 1-byte page).
// Decode bounded gzip once; binary search avoids parsing tens of thousands of JSON objects.
const shards=[];
for(const prefix of '0123456789abcdef'){
 const sorted=[...lookup].filter(([key])=>key[0]===prefix).sort(([a],[b])=>a.localeCompare(b));
 const count=sorted.reduce((n,[,list])=>n+list.length,0),data=Buffer.alloc(count*11);let offset=0;
 for(const [key,list] of sorted)for(const [doc,page] of list){Buffer.from(key,'hex').copy(data,offset);data.writeUInt16BE(doc,offset+8);data[offset+10]=page;offset+=11}
 shards.push(gzipSync(data,{level:9}).toString('base64'));
}
const encodedBytes=shards.reduce((n,s)=>n+s.length,0);
if(encodedBytes>4000000)throw Error('Bundle budget exceeded');
const folder=dirname(output),stem=basename(output,'.js'),one=stem+'-a.js',two=stem+'-b.js';
if([output,join(folder,one),join(folder,two)].some(existsSync))throw Error('Candidate outputs must be new files');
writeFileSync(join(folder,one),'// Generated hash shards only.\nexport const shards='+JSON.stringify(shards.slice(0,8))+';\n',{flag:'wx'});
writeFileSync(join(folder,two),'// Generated hash shards only.\nexport const shards='+JSON.stringify(shards.slice(8))+';\n',{flag:'wx'});
writeFileSync(output,'// Generated from verified public PDF pages; no raw text.\nimport {shards as a} from '+JSON.stringify('./'+one)+';\nimport {shards as b} from '+JSON.stringify('./'+two)+';\nexport const metadata='+JSON.stringify(meta)+';\nexport const phraseCount='+lookup.size+';\nexport const shards=[...a,...b];\n',{flag:'wx'});
console.log(JSON.stringify({documents:meta.length,pages:meta.reduce((n,m)=>n+m[4],0),phraseKeys:lookup.size,encodedBytes,skipped:manifest.length-meta.length}));
