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
   const route='/'+String(req.query.route||'').replace(/^\/+/,''),slug=route.startsWith('/article/')?decodeURIComponent(route.slice(9)):null;
   let articles,ads,article,redirect;
   if(db){
    articles=(await db.query("SELECT document - 'html' AS doc FROM articles WHERE "+publicWhere)).rows.map(r=>r.doc);
    ads=(await db.query('SELECT document FROM campaigns')).rows.map(r=>r.document).filter(a=>content.activeAd(a,Date.now()));
    if(slug){article=(await db.query('SELECT document FROM articles WHERE slug=$1 AND '+publicWhere,[slug])).rows[0]?.document;
     if(!article)redirect=(await db.query('SELECT a.slug FROM article_redirects r JOIN articles a ON a.id=r.article_id WHERE r.slug=$1 AND '+publicWhere,[slug])).rows[0]}
   }else{
    const {state}=await read();articles=state.articles.filter(a=>content.visible(a));ads=state.ads.filter(a=>content.activeAd(a,Date.now()));article=articles.find(a=>a.slug===slug);
   }
   const result=reader({route,query:String(req.query.q||'').slice(0,300),articles,article,redirect,ads,appearance:db?(await readDesign(db.query)).live:{}});
   res.setHeader('Cache-Control','private, no-store');
   if(result.location){res.setHeader('Location',result.location);return res.status(result.status).end()}
   res.setHeader('Content-Type',result.type+'; charset=utf-8');return res.status(result.status).send(req.method==='HEAD'?'':result.body);
  }catch(e){return res.status(503).send('Kynetra is temporarily unavailable. Please try again shortly.')}
 };
}
export default (req,res)=>readerHandler()(req,res);

