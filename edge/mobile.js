import {summary} from '../lib/public-notice-view.js';
import {selectNotices,currentStatus} from '../lib/static-search.js';
import {kinds,regions} from '../lib/academic.js';
export async function mobileResponse(req,url,load){
 const p=url.searchParams;
 const invalid=()=>Response.json({error:'Invalid filters.'},{status:400,headers:{'Cache-Control':'no-store'}});
 if([...p.keys()].some(k=>p.getAll(k).length>1))return invalid();
 let data;
 if(p.has('id')){
  const id=p.get('id');
  const map=await load('notices');
  if(!Object.hasOwn(map,id))return Response.json({error:'Notification unavailable.'},{status:404,headers:{'Cache-Control':'no-store'}});
  const item=await load('item-'+id);
  data={version:1,item:{...item,status:currentStatus(item)}};
 }else if(p.get('view')==='terms'){
  data={version:1,terms:(await load('context')).terms,kinds,regions};
 }else{
  const f=Object.fromEntries(['kind','region','subject','institution','qualification','category','q','page','archive'].filter(k=>p.has(k)).map(k=>[k,p.get(k)]));
  if(f.kind&&!Object.hasOwn(kinds,f.kind))return invalid();
  let record;
  try{const rows=(await Promise.all((f.kind?[f.kind]:Object.keys(kinds)).map(load))).flat();record=selectNotices(rows,f).record}catch(e){if(e.httpStatus===400)return invalid();throw e}
  data={version:1,page:record.page,more:record.more,items:record.items.map(summary)};
 }
 const body=JSON.stringify(data);
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)));
 const etag='"'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')+'"';
 const headers={'X-Robots-Tag':'noindex, nofollow','Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=0, must-revalidate','ETag':etag,'X-Content-Type-Options':'nosniff'};
 if(req.headers.get('If-None-Match')?.split(',').some(s=>s.trim().replace(/^W\//,'')===etag||s.trim()==='*'))return new Response(null,{status:304,headers});
 return new Response(req.method==='HEAD'?null:body,{headers});
}
