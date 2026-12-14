import {attachedPdfUrl} from './notice-actions.js';
import {noticePath} from './academic.js';
const fields=['id','title','kind','region','opens','closes','publish_at','updated_at','status','terms'];
const pick=(row,keys)=>Object.fromEntries(keys.map(k=>[k,row[k]??null]));
const safeUrl=value=>{
 try {const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;} catch{return null;}
};
export const summary=row=>({...pick(row,fields),path:noticePath(row)});
export function detail(n){
 const source=safeUrl(n.source_url),direct=source&&/\.pdf(?:$|[?#])/i.test(source);
 return {...summary(n),description:n.description,official_url:direct?null:source,pdf_url:attachedPdfUrl(n.pdf)||(direct?source:null),application_url:safeUrl(n.metadata?.application),amendment_url:safeUrl(n.metadata?.amendment),reference:n.metadata?.reference||null,verified:n.metadata?.verified||null};
}
