import {withDatabase} from '../lib/active-storage.js';
import {randomUUID} from 'node:crypto';
import {BlobPreconditionFailedError} from '@vercel/blob';
import content from '../lib/content.bundle.cjs';
import {validBearer,sessionCookie,cookieName} from '../lib/session.js';
import {identity,projectState,revoke} from '../lib/accounts.js';
import {makeBackup} from '../lib/backup.js';
import {mutate,snapshot,publicWhere,problem,assetsIn} from '../lib/repository.js';
import {database} from '../lib/database.js';
import {readLegacy,saveLegacy} from '../lib/storage.js';

export function contentHandler({db=database(),read=readLegacy,save=saveLegacy}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  try{
   if(req.method==='GET'&&req.query?.previewCheck==='1'){
    const branch=process.env.VERCEL_GIT_COMMIT_REF;
    if(process.env.VERCEL_ENV!=='preview'||branch!=='ops/stage-v03-acceptance')return res.status(404).end();
    return res.json({branch});
   }
   if(req.method==='GET'){
    if(!db)return res.json(content.publicState((await read()).state));
    const articles=(await db.query('SELECT document FROM articles WHERE '+publicWhere)).rows.map(r=>r.document);
    const ads=(await db.query('SELECT document FROM campaigns')).rows.map(r=>r.document);
    return res.json(content.publicState({articles,ads}));
   }
   if(req.method!=='POST')throw problem(405,'Method not allowed');
   let b;
   try{b=typeof req.body==='string'?JSON.parse(req.body):req.body}catch{throw problem(400,'Invalid JSON')}
   if(!b || typeof b.action!=='string')throw problem(400,'Action required');
   const user=await identity(req,db);
   if(!user)throw problem(401,'Sign in to Kynetra Studio.');
   if(b.action==='login'){
    if(!validBearer(req))throw problem(401,'Administrator credential required');
    res.setHeader('Set-Cookie',sessionCookie());return res.json({ok:true});
   }
   if(b.action==='logout'){res.setHeader('Set-Cookie',[cookieName+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0',await revoke(req,db)]);return res.json({ok:true})}
   if(user.role!=='administrator' && !['list','getArticle','sanitize','import','saveArticle','revisions','deleteArticle','restoreRevision'].includes(b.action))throw problem(403,'Administrator access required');
   if(user.role==='author' && !['list','getArticle','sanitize','import','saveArticle'].includes(b.action))throw problem(403,'Editor access required');
   if(b.action==='sanitize')return res.json({html:content.safeHtml(b.html)});
   if(b.action==='import'){
    // Compatibility for installed clients using the old small-file endpoint.
    if(typeof b.data!=='string'||b.data.length>3800000)throw problem(413,'Use the local Word importer for large files.');
    const {convertDocx}=await import('../lib/docx.js');
    const converted=await convertDocx(new Blob([Buffer.from(b.data,'base64')]),async(id,blob)=>'data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64'));
    return res.json({...converted,html:content.safeHtml(converted.html)});
   }
   if(db){
    if(b.action==='list')return res.json({...projectState({...await db.transaction(q=>snapshot(q,b.summaries===true)),storage:'postgres'},user),draftOwner:user.id||'admin'});
    if(b.action==='backup')return res.json(makeBackup(await db.transaction(q=>snapshot(q))));
    if(b.action==='getArticle'){const r=await db.query('SELECT document FROM articles WHERE id=$1',[b.id]);if(!r.rows.length || (user.role==='author'&&r.rows[0].document.ownerId!==user.id))throw problem(404,'Article unavailable');return res.json(r.rows[0].document)}
    if(b.action==='revisions')return res.json((await db.query("SELECT revision,saved_at,document->>'title' AS title FROM article_revisions WHERE article_id=$1 ORDER BY revision DESC LIMIT 100",[b.id])).rows);
   }
   let legacy;
   if(!db){
    legacy=await read(!['list','backup','getArticle'].includes(b.action));
    if(b.action==='list')return res.json({...legacy.state,storage:'blob'});
    if(b.action==='backup')return res.json(makeBackup(legacy.state));
    if(b.action==='getArticle'){const a=legacy.state.articles.find(a=>a.id===b.id);if(!a)throw problem(404,'Article unavailable');return res.json(a)}
    if(legacy.state.version!==b.version)throw problem(409,'Content changed. Reload before applying this edit.');
   }
   const action=b.action;
   const id=String(b.article?.id || b.ad?.id || b.id || randomUUID());
   const build=async(old,q)=>{
    if(action==='restoreRevision'){
     const {rows}=await q('SELECT document FROM article_revisions WHERE revision=$1 AND article_id=$2',[b.revision,id]);
     if(!rows.length)throw problem(404,'Revision unavailable');
     return {...rows[0].document,status:'draft',updatedAt:new Date().toISOString()};
    }
    if(user.role==='author' && ((old&&old.ownerId!==user.id)||b.article?.status!=='draft'||old?.status==='published'||old?.status==='scheduled'))throw problem(403,'Authors can save their own unpublished drafts.');
    if(user.role==='author')for(const asset of assetsIn(b.article)){
     const {rows}=await q('SELECT 1 FROM asset_grants WHERE asset_id=$1 AND user_id=$2',[asset,user.id]);if(!rows.length)throw problem(403,'Upload images through your own media library.');
    }
    try{return action==='saveAd'?{...content.ad(b.ad),id}:{...content.article(b.article,old),id,ownerId:old?.ownerId||user.id}}catch(e){throw problem(400,e.message)}
   };
   if(db){const saved=await mutate(db,b.version,action,id,build);return res.json(projectState({...saved,storage:'postgres',savedId:id},user))}
   const {state,etag}=legacy;
   if(action==='saveArticle'||action==='saveAd'){
    const key=action==='saveAd'?'ads':'articles';
    const item=await build(state[key].find(r=>r.id===id));
    if(key==='articles' && state.articles.some(a=>a.id!==id&&a.slug===item.slug))throw problem(409,'URL slug already exists');
    state[key]=[...state[key].filter(a=>a.id!==id),item];
   }else if(action==='deleteArticle')state.articles=state.articles.map(a=>a.id===id?{...a,status:'trash'}:a);
   else if(action==='purgeArticle')state.articles=state.articles.filter(a=>a.id!==id||a.status!=='trash');
   else if(action==='deleteAd')state.ads=state.ads.filter(a=>a.id!==id);
   else throw problem(400,'This operation is unavailable for this store.');
   state.version++;await save(state,etag);return res.json({...state,storage:'blob',savedId:id});
  }catch(e){
   const conflict=e instanceof BlobPreconditionFailedError || e.code==='23505';
   const code=conflict?409:e.httpStatus||500;
   if(code===500)console.error('Publishing operation failed',e.name);
   return res.status(code).json({error:conflict?'Content or URL changed. Reload and review.':code===500?'Storage unavailable. Your local edit is retained.':e.message});
  }
 };
}
export default withDatabase((req,res,db)=>contentHandler({db})(req,res));
