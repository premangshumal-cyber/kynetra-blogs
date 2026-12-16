import {allowSearch} from '../lib/discovery/limits.js';
import {portal} from '../lib/portal.js';
import {isPortal,sitemap} from '../lib/seo.js';
import {errorPage,feed,support} from '../lib/support.js';
import {activeDatabase} from '../lib/active-storage.js';
import {database} from '../lib/database.js';

export function readerHandler({db=database()}={}){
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
   if(route.startsWith('/preview')||route.startsWith('/draft')||req.query.preview)return error(404);
   if(!db)return error(503);
   if(route==='/sitemap.xml'||route==='/feed.xml'){
    const rss=route==='/feed.xml',xml=await (rss?feed(db):sitemap(db));
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    return send(200,xml,rss?'application/rss+xml':'application/xml');
   }
   if(req.query.q&&(!allowSearch(process.env.VERCEL?req.headers?.['x-real-ip']:req.socket?.remoteAddress))){
    res.setHeader('Retry-After','60');return error(429);
   }
   // Match the reader's opt-out rules. Never accept analytics permission from query parameters.
   const measure=req.method==='GET'&&req.headers?.dnt!=='1'&&req.headers?.['sec-gpc']!=='1';
   const result=isPortal(route)?await portal(db,route,req.query,measure):await support(db,route);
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
export default async function serve(req,res){
 let db;
 try{db=await activeDatabase()}catch{db=null}
 return readerHandler({db})(req,res);
}
