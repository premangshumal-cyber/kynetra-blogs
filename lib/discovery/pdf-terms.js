// Server-only normalized phrase keys for a compact, non-reconstructable page index.
import {createHash} from 'node:crypto';
import {normalizeSearch} from '../search-vocabulary.js';
const stop=new Set(['the','and','for','with','from','this','that','have','will','must','shall','are','was','were','not','any','all','may','can','has','had','www','http','https','com','org','gov','edu','pdf','page','date','name','email','phone','address','application','candidate','candidates']);
const letters=/^\p{L}{2,32}$/u;
export const phraseKey=value=>createHash('sha256').update(value,'utf8').digest('hex').slice(0,16);
export function pageKeys(text){
 const clean=String(text||'').replace(/https?:\/\/\S+|\b\S+@\S+\b/giu,' ');
 const words=normalizeSearch(clean).split(' '),keys=new Set();
 for(let i=0;i<words.length;i++)for(let n=1;n<=3&&i+n<=words.length;n++){
  const parts=words.slice(i,i+n);
  if(!parts.every(w=>letters.test(w))||parts.every(w=>stop.has(w)))continue;
  if(n===1&&(parts[0].length<3||stop.has(parts[0])))continue;
  keys.add(phraseKey(parts.join(' ')));
 }
 return keys;
}
export function queryKey(p){
 if(!p||p.profile||p.conflict||p.funded||p.date||p.payment||p.netOnly||p.professorNet||p.academicClosing)return null;
 const words=normalizeSearch(p.topic).split(' ');
 if(words.length>3||!words.every(w=>letters.test(w))||words.every(w=>stop.has(w))||words.length===1&&(!p.mapped||words[0].length<3))return null;
 return phraseKey(words.join(' '));
}
