import {portal} from '../lib/portal.js';
import {isPortal,sitemap} from '../lib/seo.js';
import {visible} from '../lib/opportunities.js';
import {withDatabase} from '../lib/active-storage.js';
import {policyPage,validPage} from '../lib/editorial.js';
import {readDesign} from '../lib/preferences.js';
import {reader} from '../lib/reader.js';
import {readLegacy} from '../lib/storage.js';
import {database} from '../lib/database.js';
import {publicWhere} from '../lib/repository.js';
import content from '../lib/content.bundle.cjs';
export function readerHandler({db=database(),read=readLegacy}={}){
 return async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
  try{
   if(req.query.article){res.setHeader('Location','/article/'+encodeURIComponent(req.query.article));return res.status(308).end()}
   const route=('/'+String(req.query.route||'').replace(/^\/+/,'')).replace(/\/+$/,'')||'/',slug=route.startsWith('/article/')?decodeURIComponent(route.slice(9)):null;
   if(route.startsWith('/preview')||route.startsWith('/draft')||req.query.preview){res.setHeader('X-Robots-Tag','noindex, nofollow');return res.status(404).end()}
   if(db&&route==='/sitemap.xml'){const xml=await sitemap(db);res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control','public, max-age=60');return res.status(200).send(req.method==='HEAD'?'':xml)}
   if(db&&isPortal(route)){
    const result=await portal(db,route,req.query);
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.setHeader('Vercel-CDN-Cache-Control',result.ttl?'public, s-maxage='+result.ttl:'no-store');
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.status(200).send(req.method==='HEAD'?'':result.body);
   }
   let articles,ads,article,redirect,noticePaths=[];
   if(db){
    if(route==='/sitemap.xml')noticePaths=(await db.query('SELECT o.id FROM opportunities o WHERE '+visible+' ORDER BY o.id LIMIT 48000')).rows.map(n=>'/notification/'+n.id);
    const [summaries,campaigns]=await Promise.all([
     validPage(route.slice(1))?{rows:[]}:db.query("SELECT document - 'html' AS doc FROM articles WHERE "+publicWhere),
     db.query('SELECT document FROM campaigns')
    ]);
    articles=summaries.rows.map(r=>r.doc);
    ads=campaigns.rows.map(r=>r.document).filter(a=>content.activeAd(a,Date.now()));
    if(slug){article=(await db.query('SELECT document FROM articles WHERE slug=$1 AND '+publicWhere,[slug])).rows[0]?.document;
     if(!article)redirect=(await db.query('SELECT a.slug FROM article_redirects r JOIN articles a ON a.id=r.article_id WHERE r.slug=$1 AND '+publicWhere,[slug])).rows[0]}
   }else{
    const {state}=await read();articles=state.articles.filter(a=>content.visible(a));ads=state.ads.filter(a=>content.activeAd(a,Date.now()));article=articles.find(a=>a.slug===slug);
   }
   const [appearance,policy]=await Promise.all([
    db?readDesign(db.query).then(settings=>settings.live):{},
    db&&validPage(route.slice(1))?policyPage(db.query,route.slice(1)):null
   ]);
   const comments=db&&article&&appearance.comments?(await db.query("SELECT display_name,message FROM reader_comments WHERE article_id=$1 AND status='approved' ORDER BY created_at LIMIT 100",[article.id])).rows:[];
   const popular=db&&route==='/'&&appearance.analytics?(await db.query("SELECT target,sum(count) AS total FROM daily_counts WHERE kind='view' AND day>CURRENT_DATE-30 GROUP BY target ORDER BY total DESC LIMIT 5")).rows.map(r=>articles.find(a=>a.id===r.target)).filter(Boolean):[];
   const result=reader({route,query:String(req.query.q||'').slice(0,300),articles,article,redirect,ads,appearance,policy,comments,popular,noticePaths});
   res.setHeader('Cache-Control','private, no-store');
   if(result.location){res.setHeader('Location',result.location);return res.status(result.status).end()}
   res.setHeader('Content-Type',result.type+'; charset=utf-8');return res.status(result.status).send(req.method==='HEAD'?'':result.body);
  }catch(e){res.setHeader('Cache-Control','no-store');if(e.httpStatus)return res.status(e.httpStatus).send(e.message);return res.status(503).send('Kynetra is temporarily unavailable. Please try again shortly.')}
 };
}
export default withDatabase((req,res,db)=>readerHandler({db})(req,res));
