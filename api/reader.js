import {explore} from '../lib/explore.js';
import {paletteCSS} from '../lib/brand-theme.js';
import {allowSearch} from '../lib/discovery/limits.js';
import {portal} from '../lib/portal.js';
import {isPortal,sitemap} from '../lib/seo.js';
import {errorPage,feed,support} from '../lib/support.js';
import {activeDatabase} from '../lib/active-storage.js';
import {uuid} from '../lib/opportunities.js';
import {validPage} from '../lib/editorial.js';

export function readerHandler({db:provided,resolve=activeDatabase}={}){
 return async(req,res)=>{
  const send=(status,body,type='text/html')=>{
   res.setHeader('Content-Type',type+'; charset=utf-8');
   return res.status(status).send(req.method==='HEAD'?'':body);
  };
  const redirect=path=>{res.setHeader('Location',path);return res.status(308).end()};
  const error=status=>{
   res.setHeader('Cache-Control','private, no-store');
   res.setHeader('X-Robots-Tag','noindex, nofollow');
   return send(status,errorPage(status));
  };
  if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
  try{
   if(req.query.article)return redirect('/article/'+encodeURIComponent(req.query.article));
   const route=('/'+String(req.query.route||'').replace(/^\/+/,'')).replace(/\/+$/,'')||'/';
   if(route==='/explore'||route.startsWith('/explore/')){
    if(route==='/explore/pyq' && ['q','cursor','exam','subject','session','available','page','year'].some(k=>req.query[k]!=null&&(typeof req.query[k]!=='string'||req.query[k].length>200)))return error(400);
    if(route==='/explore/pyq' && req.query.year && (!/^\d{4}$/.test(req.query.year)||Number(req.query.year)<1980||Number(req.query.year)>2026))return error(400);
    if(route==='/explore/pyq' && req.query.page!=null&&!/^[1-9]\d{0,5}$/.test(req.query.page))return error(400);
    if(route==='/explore/pyq' && req.query.q && !allowSearch(process.env.VERCEL?req.headers?.['x-real-ip']:req.socket?.remoteAddress)){res.setHeader('Retry-After','60');return error(429);}
    const html=await explore(route+'/',()=>provided??resolve(),req.query);
    if(!html)return error(404);
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    return send(200,html);
   }
   if(route==='/brand-palette'){
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('X-Robots-Tag','noindex');
    try{
     const db=provided===undefined?await resolve():provided;
     const {rows:[row]}=await db.query("SELECT live->>'brandTheme' AS brand FROM appearance WHERE singleton=1");
     res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=30');
     return send(200,paletteCSS(row?.brand),'text/css');
    }catch{
     res.setHeader('Cache-Control','no-store');
     return send(503,'','text/css');
    }
   }
   if(route.startsWith('/preview')||route.startsWith('/draft')||req.query.preview)return error(404);
   // Avoid opening a sleeping database for static or impossible routes.
   const listing=isPortal(route);
   const xmlRoute=route==='/sitemap.xml'||route==='/feed.xml';
   if(route.startsWith('/notification/')&&!uuid.test(route.slice(14))||
      route.startsWith('/notice/')&&!uuid.test(route.slice(-36)))return error(404);
   if(listing&&req.query.q!=null&&(typeof req.query.q!=='string'||req.query.q.length>250))return error(400);
   if(route==='/articles')return error(410);
   const fixed=route==='/categories';
   if(!fixed&&!listing&&!xmlRoute&&!validPage(route.slice(1))&&
      !route.startsWith('/article/')&&!route.startsWith('/institutions/'))return error(404);
   if(!xmlRoute&&req.query.q&&!allowSearch(process.env.VERCEL?req.headers?.['x-real-ip']:req.socket?.remoteAddress)){
    res.setHeader('Retry-After','60');return error(429);
   }
   let db=provided;
   if(!fixed&&db===undefined){
    try{db=await resolve()}catch{return error(503)}
   }
   if(!fixed&&!db)return error(503);
   if(xmlRoute){
    const rss=route==='/feed.xml',xml=await (rss?feed(db):sitemap(db));
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    return send(200,xml,rss?'application/rss+xml':'application/xml');
   }
   // Match the reader's opt-out rules. Never accept analytics permission from query parameters.
   const measure=req.method==='GET'&&req.headers?.dnt!=='1'&&req.headers?.['sec-gpc']!=='1';
   const result=listing?await portal(db,route,req.query,measure):await support(db,route);
   if(process.env.VERCEL_ENV==='preview'&&result.searchProvider)res.setHeader('X-Kynetra-Search',result.searchProvider);
   if(result.location)return redirect(result.location);
   res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
   if(req.query.q){
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Robots-Tag','noindex, follow');
   }
   res.setHeader('Vercel-CDN-Cache-Control',!req.query.q&&result.ttl?'public, s-maxage='+result.ttl:'no-store');
   return send(200,result.body);
  }catch(e){return error(e.httpStatus|| (e instanceof URIError?400:500))}
 };
}
export default readerHandler();
