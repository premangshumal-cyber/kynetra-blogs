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
  // Editorial previews must reflect the committed revision on the next request.
  const preview = process.env.VERCEL_ENV === 'preview';
  if (preview) {
   res.setHeader('Cache-Control','private, no-store');
   res.setHeader('Vercel-CDN-Cache-Control','no-store');
  }
  if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
  try{
   if(req.query.article)return redirect('/article/'+encodeURIComponent(req.query.article));
   const route=('/'+String(req.query.route||'').replace(/^\/+/,'')).replace(/\/+$/,'')||'/';
   if(route.startsWith('/preview')||route.startsWith('/draft')||req.query.preview)return error(404);
   if(!db)return error(503);
   if(route==='/sitemap.xml'||route==='/feed.xml'){
    const rss=route==='/feed.xml',xml=await (rss?feed(db):sitemap(db));
    if (!preview) {
     res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
     res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=30');
    }
    return send(200,xml,rss?'application/rss+xml':'application/xml');
   }
   const result=isPortal(route)?await portal(db,route,req.query):await support(db,route);
   if(result.location)return redirect(result.location);
   if (!preview) {
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control',result.ttl?'public, s-maxage='+result.ttl:'no-store');
   }
   return send(200,result.body);
  }catch(e){return error(e.httpStatus|| (e instanceof URIError?400:500))}
 };
}
export default async function serve(req,res){
 let db;
 try{db=await activeDatabase()}catch{db=null}
 return readerHandler({db})(req,res);
}
