// Operator-only candidate generation from source-verified, high-confidence OCR
// segments. No body text, eligibility claims or remote uploads.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {pageKeys} from '../lib/discovery/pdf-terms.js';
const [manifestPath,pdfDir,ocrDir,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node scripts/build-pdf-ocr-index.mjs manifest.json pdf-directory ocr-directory candidate.js');
const rows=JSON.parse(readFileSync(manifestPath,'utf8'));if(!Array.isArray(rows)||rows.length>200)throw Error('Manifest outside bound');
const meta=[],lookup=new Map(),seen=new Set();
for(const r of rows){
 const path=join(ocrDir,r.id+'.json');if(!r.verified||!existsSync(path))continue;
 if(!['phd','project','central','state','exam'].includes(r.kind)||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||seen.has(r.id)||!/^https:\/\/[a-z\d.-]+\/[^?#]*\.pdf(?:[?#].*)?$/i.test(r.source)||!/^([\da-f]{64})$/.test(r.expected)||r.sha!==r.expected)throw Error('Invalid verified source metadata');
 const bytes=readFileSync(join(pdfDir,'kynetra-verified-'+r.id+'.pdf'));if(bytes.length>12000000||bytes.subarray(0,5).toString()!=='%PDF-'||createHash('sha256').update(bytes).digest('hex')!==r.sha)throw Error('Source byte mismatch');
 const o=JSON.parse(readFileSync(path,'utf8'));
 if(o.method!=='ocr-high-confidence'||o.confidence_min!==90||o.source_hash!==r.sha||!Number.isSafeInteger(o.total_pages)||o.total_pages<1||o.total_pages>110||!Array.isArray(o.pages)||o.pages.length>110||o.pages.some(p=>!Number.isSafeInteger(p.page)||p.page<1||p.page>o.total_pages||!Array.isArray(p.segments)||p.segments.some(s=>typeof s!=='string'||s.length>10000)))throw Error('Invalid confidence-gated OCR');
 if(!Number.isSafeInteger(o.unprocessed)||o.unprocessed<0||!Array.isArray(o.unreadable)||o.unreadable.some(p=>!Number.isSafeInteger(p)||p<1||p>o.total_pages)||new Set([...o.pages.map(p=>p.page),...o.unreadable]).size!==o.pages.length+o.unreadable.length||o.pages.length+o.unreadable.length+o.unprocessed!==o.total_pages)throw Error('Incomplete OCR coverage accounting');
 if(!o.pages.length)continue;
 const id=meta.length;seen.add(r.id);meta.push([r.id,r.revision,r.source,r.sha,o.total_pages,o.pages.length]);
 for(const page of o.pages)for(const text of page.segments)for(const key of pageKeys(text)){
  const list=lookup.get(key)||[];if(!list.some(([i])=>i===id))list.push([id,page.page]);lookup.set(key,list);
 }
}
if(!meta.length||lookup.size>350000)throw Error('Empty or oversized OCR index');
const shards=[];
for(const prefix of '0123456789abcdef'){
 const sorted=[...lookup].filter(([key])=>key[0]===prefix).sort(([a],[b])=>a.localeCompare(b));const count=sorted.reduce((n,[,list])=>n+list.length,0),data=Buffer.alloc(count*11);let at=0;
 for(const [key,list] of sorted)for(const [doc,page] of list){Buffer.from(key,'hex').copy(data,at);data.writeUInt16BE(doc,at+8);data[at+10]=page;at+=11}
 shards.push(gzipSync(data,{level:9}).toString('base64'));
}
const encodedBytes=shards.reduce((n,s)=>n+s.length,0);if(encodedBytes>2000000)throw Error('OCR bundle outside bound');
writeFileSync(output,'// Generated high-confidence OCR phrase keys; no raw text.\nexport const metadata='+JSON.stringify(meta)+';\nexport const phraseCount='+lookup.size+';\nexport const shards='+JSON.stringify(shards)+';\n',{flag:'wx'});
console.log(JSON.stringify({documents:meta.length,readablePages:meta.reduce((n,m)=>n+m[5],0),totalPages:meta.reduce((n,m)=>n+m[4],0),keys:lookup.size,encodedBytes}));
