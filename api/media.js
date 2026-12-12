import {rangeResponse} from '../edge/media.js';
import {visible} from '../lib/opportunities.js';
import {verifyStream} from '../lib/media-integrity.js';
import {get,head,put,BlobNotFoundError} from '@vercel/blob';
import {generateClientTokenFromReadWriteToken} from '@vercel/blob/client';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {identity} from '../lib/accounts.js';
import {namespace,readLegacy} from '../lib/storage.js';
import {withDatabase} from '../lib/active-storage.js';
import {publicWhere,assetsIn} from '../lib/repository.js';
import content from '../lib/content.bundle.cjs';
const types={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf',jpg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp'};
export async function readable(id,db){
 const path='/api/media?id='+id;
 if(db){
  if(id.endsWith('.pdf')&&(await db.query('SELECT 1 FROM opportunities o WHERE o.pdf=$1 AND '+visible+' LIMIT 1',[id])).rows.length)return true;
  const refs=await db.query('SELECT 1 FROM articles JOIN article_media ON articles.id=article_media.article_id WHERE asset_id=$1 AND '+publicWhere+' LIMIT 1',[id]);
  if(refs.rows.length)return true;
  const ads=await db.query("SELECT document FROM campaigns WHERE document->>'image'=$1",[path]);
  return ads.rows.some(r=>content.activeAd(r.document,Date.now()));
 }
 const {state}=await readLegacy();
 return state.articles.some(a=>content.visible(a)&&assetsIn(a).includes(id))||state.ads.some(a=>a.image===path&&content.activeAd(a,Date.now()));
}
async function verified(pathname,id){
 const marker=namespace()+'verified/'+id+'.json';
 const cached=await get(marker,{access:'private',useCache:false});
 if(cached?.statusCode===200){await cached.stream.cancel();return true}
 const obj=await get(pathname,{access:'private',useCache:false});if(obj?.statusCode!==200)return false;
 const size=await verifyStream(Readable.fromWeb(obj.stream),id,(content.documentId(id)?200:64)*1024*1024);
 await put(marker,JSON.stringify({size,digest:id.split('.')[0]}),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'application/json'});
 return true;
}
export default withDatabase(async(req,res,db)=>{
 res.setHeader('Cache-Control','private, no-store');
 const id=req.method==='POST'?req.body?.id:req.query?.id;
 if(!content.assetId(id)&&!content.documentId(id))return res.status(400).json({error:'Invalid asset identifier'});
 const pathname=namespace()+'media/'+id;
 const type=types[id.split('.').pop()];
 try{
  if(req.method==='POST'){
   const user=await identity(req,db);if(!user)return res.status(401).end();
   const size=Number(req.body.size);
   if(!Number.isSafeInteger(size)||size<1||size>(content.documentId(id)?200:64)*1024*1024)return res.status(413).json({error:'Asset exceeds its file-size limit'});
   try{const existing=await head(pathname);
    if(user.role==='author'&&!(await db.query('SELECT 1 FROM asset_grants WHERE asset_id=$1 AND user_id=$2',[id,user.id])).rows.length)return res.status(403).json({error:'Image is assigned to another workspace.'});
    if(existing.size!==size)return res.status(409).json({error:'Asset size mismatch'});if(!await verified(pathname,id))return res.status(409).json({error:'Asset verification pending'});if(db&&id.endsWith('.pdf'))await db.query('INSERT INTO verified_documents(id) VALUES($1) ON CONFLICT DO NOTHING',[id]);return res.json({exists:true})}catch(e){if(!(e instanceof BlobNotFoundError))throw e}
   if(user.role==='author')await db.query('INSERT INTO asset_grants VALUES($1,$2) ON CONFLICT DO NOTHING',[id,user.id]);
   const token=await generateClientTokenFromReadWriteToken({pathname,allowedContentTypes:[type],maximumSizeInBytes:size,addRandomSuffix:false,allowOverwrite:false,validUntil:Date.now()+15*60000});
   return res.json({pathname,token});
  }
  if(req.method!=='GET')return res.status(405).end();
  const user=await identity(req,db);
  if(id.endsWith('.docx')&&!user)return res.status(404).end();
  if(!user || user.role==='author'){
   const own=user?.role==='author'&&db&&(await db.query("SELECT 1 FROM asset_grants WHERE asset_id=$1 AND user_id=$2 LIMIT 1",[id,user.id])).rows.length;
   if(!own&&(id.endsWith('.docx')||!await readable(id,db)))return res.status(404).end();
  }
  if(!await verified(pathname,id))return res.status(404).end();
  const file=await get(pathname,{access:'private'});
  if(file?.statusCode!==200)return res.status(404).end();
  if(id.endsWith('.docx'))res.setHeader('Content-Disposition','attachment; filename="source.docx"');
  res.setHeader('Content-Type',type);res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
  if(id.endsWith('.pdf')){
   const headers=new Headers();
   for(const name of ['range','if-range'])if(typeof req.headers[name]==='string')headers.set(name,req.headers[name]);
   const source=new Response(file.stream,{headers:{ETag:'"'+id+'"'}});
   const size=file.blob?.size;
   const response=await rangeResponse({method:req.method,headers},source,size>0?size:undefined);
   for(const [name,value] of response.headers)res.setHeader(name,value);
   res.status(response.status);
   if(!response.body)return res.end();
   return await pipeline(Readable.fromWeb(response.body),res);
  }
  return await pipeline(Readable.fromWeb(file.stream),res);
 }catch(e){if(!res.headersSent)return res.status(503).json({error:'Media storage unavailable'});res.destroy()}
});
