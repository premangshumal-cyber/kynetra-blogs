import {publicAction} from './public-actions.js';
import {serveMedia} from './media.js';
import {mobileResponse} from './mobile.js';
import {isPortal} from '../lib/seo.js';
import {searchPage} from '../lib/static-search.js';

const mediaSizes=typeof KYNETRA_PUBLIC_MEDIA_SIZES==='undefined'?{}:KYNETRA_PUBLIC_MEDIA_SIZES;
const getOnly={'Allow':'GET, HEAD','Cache-Control':'no-store'};
const queryKeys=new Set(['kind','region','subject','subject_name','q','institution','qualification','category','page','exam_group','recruitment_group','archive']);
const media=/^[a-f0-9]{64}\.(pdf|png|jpg|webp|gif)$/;
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname.replace(/\/+$/,'')||'/';
 // Staging never submits to a production account. Only explicit private navigation leaves the public site.
 if(path==='/studio'||path.startsWith('/studio/')){
  if(!env.STUDIO_ORIGIN)return new Response('Staging Studio is unavailable.',{status:503,headers:{'Cache-Control':'no-store'}});
  return Response.redirect(new URL(path,env.STUDIO_ORIGIN),302);
 }
 if(path==='/api/management')return publicAction(req,env);
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:getOnly});
 const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 if(url.searchParams.has('preview')||path.startsWith('/_data')||path.startsWith('/draft')||path.startsWith('/preview'))return missing();
 const load=async key=>{
  const r=await env.ASSETS.fetch(new URL('/_data/'+key+'.json',url));
  if(!r.ok)throw Error('Index unavailable');return r.json();
 };
 if(path==='/api/public-notices')return mobileResponse(req,url,load);
 if(path.startsWith('/media/'))return media.test(path.slice(7))?serveMedia(req,env.ASSETS,url,mediaSizes[path.slice(7)]):missing();
 if(path==='/api/media'){
  const id=url.searchParams.get('id')||'';
  if(!media.test(id))return missing();
  const u=new URL('/media/'+id,url);
  return serveMedia(req,env.ASSETS,u,mediaSizes[id]);
 }
 if(path.startsWith('/api/'))return missing();
 if(/^\/(notification|notice)\//.test(path)){
  if(path.startsWith('/notice/')){const existing=await env.ASSETS.fetch(req);if(existing.status!==404)return existing}
  const id=path.slice(-36),map=await load('notices');
  if(!Object.hasOwn(map,id))return missing();
  if(path!==map[id].replace(/\/$/,''))return Response.redirect(new URL(map[id],url),308);
 }
 if(isPortal(path)&&!/^\/notice\//.test(path)&&[...url.searchParams.keys()].some(k=>queryKeys.has(k))){
  const input=Object.fromEntries([...url.searchParams].filter(([k])=>queryKeys.has(k)));
  try{
   const html=await searchPage(path,input,load);
   return new Response(req.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, follow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
  }catch(e){return new Response(null,{status:e.httpStatus||503,headers:{'Cache-Control':'no-store'}})}
 }
 if(path==='/articles')return new Response(null,{status:410,headers:{'Cache-Control':'no-store'}});
 return env.ASSETS.fetch(req);
}};
