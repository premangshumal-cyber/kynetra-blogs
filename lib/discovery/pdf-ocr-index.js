// OCR possible matches use explicitly lower confidence than selectable text.
// Only exact source/revision matches are eligible, and never profile queries.
import {gunzipSync} from 'node:zlib';
import {metadata,shards,phraseCount} from './pdf-ocr-index-data.js';
import {queryKey} from './pdf-terms.js';
import {noticeLinks} from '../notice-actions.js';
const cache=new Map();
function index(key){
 const prefix=Number.parseInt(key[0],16);
 if(!cache.has(prefix)){
  const data=gunzipSync(Buffer.from(shards[prefix],'base64'),{maxOutputLength:1024*1024});
  if(data.length%11)throw Error('Invalid OCR PDF index');
  cache.set(prefix,data);
 }
 return cache.get(prefix);
}
export function ocrPageCandidates(p){
 const key=queryKey(p),out=new Map();if(!key)return out;
 const value=Buffer.from(key,'hex'),data=index(key),n=data.length/11;let lo=0,hi=n;
 while(lo<hi){const mid=(lo+hi)>>>1;if(Buffer.compare(data.subarray(mid*11,mid*11+8),value)<0)lo=mid+1;else hi=mid}
 for(let i=lo;i<n&&Buffer.compare(data.subarray(i*11,i*11+8),value)===0;i++){
  const at=i*11,doc=data.readUInt16BE(at+8),page=data[at+10],m=metadata[doc];
  if(m&&page>0&&page<=m[4])out.set(m[0],{revision:m[1],source:m[2],page});
 }
 return out;
}
export function ocrPageEvidence(row,p,candidates=ocrPageCandidates(p)){
 const hit=candidates.get(row.id);
 if(hit&&row.revision===hit.revision&&noticeLinks(row).pdf===hit.source)return {page:hit.page,ocr:true,snippet:'Possible OCR phrase match on the verified official PDF. Scanned text may be misread; check the original page and complete requirements (source checked 29 Dec 2026).'};
 return null;
}
export function ocrCoverage(){return {documents:metadata.length,pages:metadata.reduce((n,x)=>n+x[5],0),totalPages:metadata.reduce((n,x)=>n+x[4],0),keys:phraseCount}}
