import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {noticePath} from '../lib/seo.js';
import {detail} from '../lib/public-notice-view.js';
import {eligibilityPanel,eligibilityForm} from '../lib/eligibility-panel.js';
import {escape} from '../lib/reader-shell.js';
import {selectNotices} from '../lib/static-search.js';

// Fail before promotion. Never put the source rows or editorial metadata in logs.
export async function verifyRelease(root,details,{now=new Date()}={}){
 const read=file=>readFile(join(root,file),'utf8');
 const json=async key=>JSON.parse(await read('_data/'+key+'.json'));
 const check=(ok,what)=>{if(!ok)throw Error('Release integrity check failed: '+what)};
 const same=(a,b)=>isDeepStrictEqual([...a].sort(),[...b].sort());
 const ids=[...details.keys()].sort(),map=await json('notices');
 const names=await readdir(join(root,'_data'));
 check(same(ids,Object.keys(map)),'public IDs');
 check(same(names.filter(n=>n.startsWith('item-')),ids.map(id=>'item-'+id+'.json')),'detail projections');
 const kinds=(await json('context')).kinds;
 const rows=(await Promise.all(kinds.map(json))).flat();
 check(same(ids,rows.map(r=>r.id)),'search index IDs');
 const indexed=new Map(rows.map(r=>[r.id,r]));
 const xml=await read('sitemap.xml');
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname).filter(p=>p.startsWith('/notice/'));
 check(same(urls,Object.values(map)),'sitemap IDs');
 const counts={open:0,archived:0,upcoming:0,links:0,amendments:0,forms:0};
 const states=new Map();
 for(const archive of ['0','1']){
  for(let page=1;page<=Math.ceil(rows.length/24)+1;page++){
   const {record}=selectNotices(rows,{archive,page},now);
   for(const row of record.items){
    check(!states.has(row.id),'duplicate search result');
    states.set(row.id,row.status);
   }
   if(!record.more)break;
  }
 }
 for(const [id,n] of details){
  const path=noticePath(n),r=indexed.get(id);
  check(map[id]===path && path.startsWith('/notice/') && !path.includes('..'),'canonical URL');
  const item=await json('item-'+id);
  check(isDeepStrictEqual(item,JSON.parse(JSON.stringify(detail(n)))),'mobile detail');
  check(states.get(id)===n.status && Object.hasOwn(counts,n.status),'deadline status');
  check(r.pdf===n.pdf && r.source_url===n.source_url && isDeepStrictEqual(r.terms,n.terms),'search sources and terms');
  const html=await read(path.slice(1)+'index.html');
  check(html.includes('data-notification="'+id+'"'),'notice page');
  const form=eligibilityForm(n);
  check(html.includes(eligibilityPanel(n)) && (form?html.includes(form):!html.includes('id="eligibility-form"')),'eligibility');
  if(item.pdf_url)check(html.includes('href="'+escape(item.pdf_url)+'"'),'document link');
  if(n.metadata?.amendment){
   check(html.includes('href="'+escape(n.metadata.amendment)+'"'),'amendment');
   counts.amendments++;
  }
  counts[n.status]++;counts.links+=n.terms.length;if(form)counts.forms++;
 }
 return {...counts,publicIdSha256:createHash('sha256').update(JSON.stringify(ids)).digest('hex')};
}
