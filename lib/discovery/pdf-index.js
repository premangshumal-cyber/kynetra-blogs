// Server-only, lazy and bounded. Query terms are never logged or persisted.
import {gunzipSync} from 'node:zlib';
import {shards,metadata,phraseCount} from './pdf-index-data.js';
import {queryKey} from './pdf-terms.js';
import {noticeLinks} from '../notice-actions.js';
const cache=new Map();
function index(key){
 const prefix=Number.parseInt(key[0],16);
 if(!cache.has(prefix)){
  const data=gunzipSync(Buffer.from(shards[prefix],'base64'),{maxOutputLength:1024*1024});
  if(data.length%11)throw Error('Invalid PDF index');
  cache.set(prefix,data);
 }
 return cache.get(prefix);
}
function matches(key){
 if(!key)return [];
 const value=Buffer.from(key,'hex'),data=index(key),n=data.length/11;
 let lo=0,hi=n;
 while(lo<hi){const mid=(lo+hi)>>>1;if(Buffer.compare(data.subarray(mid*11,mid*11+8),value)<0)lo=mid+1;else hi=mid}
 const out=[];
 for(let i=lo;i<n&&Buffer.compare(data.subarray(i*11,i*11+8),value)===0;i++){
  const offset=i*11,doc=data.readUInt16BE(offset+8),page=data[offset+10];
  if(doc<metadata.length&&page>0&&page<=metadata[doc][4])out.push([doc,page]);
 }
 return out;
}
export function indexedPageCandidates(p){
 const found=new Map();
 for(const [i,page] of matches(queryKey(p))){
  const [id,revision,source]=metadata[i];
  found.set(id,{revision,source,page});
 }
 return found;
}
export function hasIndexedPageTopic(p){return indexedPageCandidates(p).size>0}
export function indexedPageEvidence(row,p,candidates=indexedPageCandidates(p)){
 const hit=candidates.get(row.id);
 if(hit&&row.revision===hit.revision&&noticeLinks(row).pdf===hit.source)return {page:hit.page,snippet:'The verified official PDF contains the searched phrase on this page. Review the document for its context and eligibility (source checked 29 Dec 2026).'};
 return null;
}
export function indexCoverage(){return {documents:metadata.length,pages:metadata.reduce((n,x)=>n+x[4],0),keys:phraseCount}}
