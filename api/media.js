import {get,head,BlobNotFoundError} from '@vercel/blob';
import {generateClientTokenFromReadWriteToken} from '@vercel/blob/client';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {authorised} from '../lib/session.js';
import {namespace,readLegacy} from '../lib/storage.js';
import {database} from '../lib/database.js';
import {publicWhere,assetsIn} from '../lib/repository.js';
import content from '../lib/content.bundle.cjs';
const types={jpg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp'};
export async function readable(id,db){
 const path='/api/media?id='+id;
 if(db){
  const refs=await db.query('SELECT 1 FROM articles JOIN article_media ON articles.id=article_media.article_id WHERE asset_id=$1 AND '+publicWhere+' LIMIT 1',[id]);
  if(refs.rows.length)return true;
  const ads=await db.query("SELECT document FROM campaigns WHERE document->>'image'=$1",[path]);
  return ads.rows.some(r=>content.activeAd(r.document,Date.now()));
 }
 const {state}=await readLegacy();
 return state.articles.some(a=>content.visible(a)&&assetsIn(a).includes(id))||state.ads.some(a=>a.image===path&&content.activeAd(a,Date.now()));
}
export default async function(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const id=req.method==='POST'?req.body?.id:req.query?.id;
 if(!content.assetId(id))return res.status(400).json({error:'Invalid asset identifier'});
 const pathname=namespace()+'media/'+id;
 const type=types[id.split('.').pop()];
 try{
  if(req.method==='POST'){
   if(!authorised(req))return res.status(401).end();
   const size=Number(req.body.size);
   if(!Number.isSafeInteger(size)||size<1||size>64*1024*1024)return res.status(413).json({error:'Individual image exceeds 64 MiB'});
   try{const existing=await head(pathname);if(existing.size!==size)return res.status(409).json({error:'Asset size mismatch'});return res.json({exists:true})}catch(e){if(!(e instanceof BlobNotFoundError))throw e}
   const token=await generateClientTokenFromReadWriteToken({pathname,allowedContentTypes:[type],maximumSizeInBytes:size,addRandomSuffix:false,allowOverwrite:false,validUntil:Date.now()+15*60000});
   return res.json({pathname,token});
  }
  if(req.method!=='GET')return res.status(405).end();
  if(!authorised(req)&&!await readable(id,database()))return res.status(404).end();
  const file=await get(pathname,{access:'private'});
  if(file?.statusCode!==200)return res.status(404).end();
  res.setHeader('Content-Type',type);res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
  return await pipeline(Readable.fromWeb(file.stream),res);
 }catch(e){if(!res.headersSent)return res.status(503).json({error:'Media storage unavailable'});res.destroy()}
}

